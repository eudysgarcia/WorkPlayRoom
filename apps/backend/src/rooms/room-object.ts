import {
  CLOSE_CODES, clientEventSchema, ERROR_MESSAGES, MAX_MESSAGE_BYTES, profileSchema, PROTOCOL_VERSION, serverEvent,
  WS_SUBPROTOCOL,
} from '@sopa/shared';
import type { ClientEvent, CreateRoomInput, ErrorCode, Profile, RoomPreview, ServerEvent } from '@sopa/shared';
import { DurableObject } from 'cloudflare:workers';
import { z } from 'zod';
import { heartbeatTimeout, readSettings } from '../env';
import type { Env } from '../env';
import { buildGameRecord, saveGame } from '../persistence/games';
import type { GameRecord } from '../persistence/games';
import { createRoomState, Room, RoomError } from './room';
import type { Effect } from './room';
import { upgradeState } from './state';
import type { BoardMap, RoomState } from './state';
import { TokenBucket } from './token-bucket';

/** Cabeceras internas Worker → sala. El Worker las construye desde cero tras autenticar. */
export const PLAYER_HEADER = 'x-sopa-player';

const MAX_SOCKETS = 32;
const MAX_VIOLATIONS = 60;
const SAVE_RETRY_MS = 15_000;
const MAX_SAVE_ATTEMPTS = 8;

const attachmentSchema = profileSchema.extend({
  id: z.string(),
  joined: z.boolean(),
  openedAt: z.number(),
});
type Attachment = z.infer<typeof attachmentSchema>;

interface PendingSave {
  record: GameRecord;
  attempts: number;
  nextAt: number;
}

interface Limits {
  messages: TokenBucket;
  reactions: TokenBucket;
  violations: number;
}

/** Coordinador de una sala: traduce sockets, alarmas y almacenamiento a las reglas de `Room`. */
export class RoomObject extends DurableObject<Env> {
  private room: Room | null = null;
  private pendingSave: PendingSave | null = null;
  private readonly limits = new WeakMap<WebSocket, Limits>();
  private readonly heartbeatMs: number;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.heartbeatMs = heartbeatTimeout(env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    void ctx.blockConcurrencyWhile(async () => {
      const state = await ctx.storage.get<RoomState>('room');
      this.pendingSave = (await ctx.storage.get<PendingSave>('pendingSave')) ?? null;
      if (!state) return;
      this.room = this.buildRoom(upgradeState(state), (await ctx.storage.get<BoardMap>('boards')) ?? {});
      // Tras un reinicio puede haber jugadores marcados como conectados cuyo socket ya no existe.
      const online = new Set(this.joinedSockets().map(([, a]) => a.id));
      for (const p of state.players) {
        if (p.connected && !online.has(p.id)) this.room.disconnect(p.id, Date.now());
      }
      await this.commit();
    });
  }

  private buildRoom(state: RoomState, boards: BoardMap): Room {
    return new Room(state, boards, readSettings(this.env), () => crypto.randomUUID());
  }

  // ── RPC desde el Worker ─────────────────────────────────────────────────────

  /** `false` si el código ya está en uso. */
  async create(code: string, input: CreateRoomInput, host: Profile & { id: string }): Promise<boolean> {
    if (this.room) return false;
    this.room = this.buildRoom(createRoomState(code, input, host, Date.now()), {});
    await this.commit();
    return true;
  }

  async preview(playerId: string | null): Promise<RoomPreview | null> {
    if (!this.room) return null;
    this.room.tick(Date.now());
    const preview = this.room.preview(playerId);
    await this.commit();
    return this.room ? preview : null;
  }

  override fetch(request: Request): Response {
    const raw = request.headers.get(PLAYER_HEADER);
    if (request.headers.get('upgrade') !== 'websocket' || !raw) return new Response(null, { status: 426 });
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response(null, { status: 429 });
    const profile: unknown = JSON.parse(decodeURIComponent(raw));
    const attachment = attachmentSchema.parse({ ...(profile as object), joined: false, openedAt: Date.now() });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(attachment);
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'sec-websocket-protocol': WS_SUBPROTOCOL },
    });
  }

  // ── Sockets ─────────────────────────────────────────────────────────────────

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const now = Date.now();
    const limits = this.limitsOf(ws, now);
    if (!limits.messages.take(now)) return this.reject(ws, limits, 'RATE_LIMITED');
    if (typeof message !== 'string' || message.length > MAX_MESSAGE_BYTES) {
      return this.reject(ws, limits, 'BAD_REQUEST');
    }
    const parsed = parseClientEvent(message);
    if ('error' in parsed) return this.reject(ws, limits, parsed.error);
    const { event } = parsed;
    if (event.type === 'reaction:send' && !limits.reactions.take(now)) {
      return this.reject(ws, limits, 'RATE_LIMITED');
    }

    const attachment = readAttachment(ws);
    if (!this.room || !attachment) return this.refuse(ws, 'ROOM_NOT_FOUND');
    this.room.tick(now);
    try {
      if (event.type === 'room:join' || event.type === 'session:resume') this.handleJoin(this.room, ws, attachment, now);
      else if (attachment.joined) this.dispatch(this.room, attachment.id, event, now);
      else throw new RoomError('INVALID_STATE');
    } catch (error) {
      if (!(error instanceof RoomError)) {
        console.error('Error al procesar', event.type, error);
        sendTo(ws, errorEvent('INTERNAL'));
      } else if (attachment.joined) sendTo(ws, errorEvent(error.code));
      else this.refuse(ws, error.code);
    }
    await this.commit();
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    await this.handleGone(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.handleGone(ws);
  }

  private handleJoin(room: Room, ws: WebSocket, attachment: Attachment, now: number): void {
    const blocked = room.blockedReason(attachment.id);
    if (blocked) throw new RoomError(blocked);
    // Una sola conexión por persona: la más reciente sustituye a las anteriores.
    for (const [other, a] of this.joinedSockets()) {
      if (other === ws || a.id !== attachment.id) continue;
      other.serializeAttachment({ ...a, joined: false });
      closeSocket(other, CLOSE_CODES.replaced, 'replaced');
    }
    ws.serializeAttachment({ ...attachment, joined: true } satisfies Attachment);
    room.join({ id: attachment.id, nickname: attachment.nickname, avatar: attachment.avatar }, now);
  }

  private dispatch(room: Room, id: string, event: ClientEvent, now: number): void {
    switch (event.type) {
      case 'room:leave': return room.leave(id, now);
      case 'room:update': return room.update(id, event.payload);
      case 'room:kick': return room.kick(id, event.payload.playerId, now);
      case 'room:rematch': return room.rematch(id, now);
      case 'player:ready': return room.setReady(id, true);
      case 'player:unready': return room.setReady(id, false);
      case 'game:start': return room.start(id, now);
      case 'game:select': return room.select(id, event.payload, now);
      case 'game:place': return room.place(id, event.payload, now);
      case 'game:word': return room.word(id, event.payload, now);
      case 'stop:answers': return room.stop().write(id, event.payload);
      case 'stop:done': return room.stop().done(id, event.payload, now);
      case 'stop:mark': return room.stop().mark(id, event.payload, now);
      case 'stop:next': return room.stop().next(id, event.payload, now);
      case 'bingo:mark': return room.markBall(id, event.payload.cell, now);
      case 'bingo:claim': return room.claimBingo(id, now);
      case 'quince:move': return room.moveTiles(id, event.payload, now);
      case 'domino:play': return room.playTile(id, event.payload, now);
      case 'room:music': return room.playMusic(id, event.payload.track, now);
      case 'reaction:send': return room.react(id, event.payload.emoji);
      case 'room:join':
      case 'session:resume': return;
    }
  }

  private async handleGone(ws: WebSocket): Promise<void> {
    const attachment = readAttachment(ws);
    if (!this.room || !attachment?.joined) return;
    ws.serializeAttachment({ ...attachment, joined: false } satisfies Attachment);
    const stillHere = this.joinedSockets().some(([other, a]) => other !== ws && a.id === attachment.id);
    if (stillHere) return;
    const now = Date.now();
    this.room.tick(now);
    this.room.disconnect(attachment.id, now);
    await this.commit();
  }

  // ── Alarma ──────────────────────────────────────────────────────────────────

  override async alarm(): Promise<void> {
    const now = Date.now();
    this.dropSilentSockets(now);
    this.room?.tick(now);
    await this.commit();
    if (this.pendingSave && now >= this.pendingSave.nextAt) await this.flushSave();
  }

  /** Detecta conexiones muertas que nunca llegaron a cerrarse (cobertura perdida, equipo suspendido). */
  private dropSilentSockets(now: number): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = readAttachment(ws);
      const seen = Math.max(
        attachment?.openedAt ?? 0,
        this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0,
      );
      if (now - seen < this.heartbeatMs) continue;
      if (attachment?.joined) {
        ws.serializeAttachment({ ...attachment, joined: false } satisfies Attachment);
        this.room?.disconnect(attachment.id, now);
      }
      closeSocket(ws, 4000, 'timeout');
    }
  }

  // ── Persistencia y envío ────────────────────────────────────────────────────

  /** Guarda el estado, ejecuta los efectos y programa la próxima alarma. */
  private async commit(): Promise<void> {
    const { room } = this;
    if (!room) return;
    const effects = room.takeEffects();
    if (effects.some((e) => e.kind === 'destroy')) return this.destroy(effects);

    // Las salidas quedan retenidas por el runtime hasta que estas escrituras se confirman.
    void this.ctx.storage.put('room', room.state);
    if (effects.some((e) => e.kind === 'boards-changed')) void this.ctx.storage.put('boards', room.boards);
    if (effects.some((e) => e.kind === 'save-results')) {
      const record = buildGameRecord(room.state, room.boards);
      if (record) {
        this.pendingSave = { record, attempts: 0, nextAt: Date.now() };
        void this.ctx.storage.put('pendingSave', this.pendingSave);
      }
    }
    this.run(effects);
    await this.schedule();
  }

  private async schedule(): Promise<void> {
    const times = [this.room?.nextDeadline() ?? null, this.pendingSave?.nextAt ?? null].filter((t) => t !== null);
    if (this.ctx.getWebSockets().length > 0) times.push(Date.now() + this.heartbeatMs);
    if (times.length > 0) await this.ctx.storage.setAlarm(Math.min(...times));
  }

  private run(effects: readonly Effect[]): void {
    const sockets = this.joinedSockets();
    for (const effect of effects) {
      if (effect.kind === 'send') {
        const text = JSON.stringify(effect.event);
        for (const [ws, a] of sockets) if (effect.to === 'all' || effect.to === a.id) sendTo(ws, text);
      } else if (effect.kind === 'disconnect') {
        for (const [ws, a] of sockets) {
          if (a.id !== effect.playerId) continue;
          ws.serializeAttachment({ ...a, joined: false } satisfies Attachment);
          closeSocket(ws, effect.code, 'bye');
        }
      }
    }
  }

  private async flushSave(): Promise<void> {
    const pending = this.pendingSave;
    if (!pending) return;
    try {
      await saveGame(this.env.DB, pending.record);
      // Mientras se guardaba pudo terminar otra partida: solo se borra la que se guardó.
      if (this.pendingSave === pending) {
        this.pendingSave = null;
        await this.ctx.storage.delete('pendingSave');
      }
    } catch (error) {
      pending.attempts++;
      console.error(`No se guardó la partida ${pending.record.id} (intento ${pending.attempts})`, error);
      if (pending.attempts >= MAX_SAVE_ATTEMPTS) {
        this.pendingSave = null;
        await this.ctx.storage.delete('pendingSave');
      } else {
        pending.nextAt = Date.now() + SAVE_RETRY_MS * pending.attempts;
        await this.ctx.storage.put('pendingSave', pending);
      }
    }
    await this.schedule();
  }

  private async destroy(effects: readonly Effect[]): Promise<void> {
    this.run(effects);
    for (const ws of this.ctx.getWebSockets()) closeSocket(ws, CLOSE_CODES.closed, 'closed');
    if (this.pendingSave) await this.flushSave();
    this.room = null;
    this.pendingSave = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  // ── Utilidades ──────────────────────────────────────────────────────────────

  private joinedSockets(): [WebSocket, Attachment][] {
    return this.ctx.getWebSockets().flatMap((ws) => {
      const a = readAttachment(ws);
      return a?.joined ? [[ws, a] as [WebSocket, Attachment]] : [];
    });
  }

  private limitsOf(ws: WebSocket, now: number): Limits {
    let limits = this.limits.get(ws);
    if (!limits) {
      limits = { messages: new TokenBucket(25, 10, now), reactions: new TokenBucket(3, 0.7, now), violations: 0 };
      this.limits.set(ws, limits);
    }
    return limits;
  }

  private reject(ws: WebSocket, limits: Limits, code: ErrorCode): void {
    limits.violations++;
    if (limits.violations > MAX_VIOLATIONS) closeSocket(ws, CLOSE_CODES.abuse, 'abuse');
    else sendTo(ws, errorEvent(code));
  }

  private refuse(ws: WebSocket, code: ErrorCode): void {
    sendTo(ws, errorEvent(code));
    closeSocket(ws, CLOSE_CODES.rejected, code);
  }
}

function parseClientEvent(message: string): { event: ClientEvent } | { error: ErrorCode } {
  let json: unknown;
  try {
    json = JSON.parse(message);
  } catch {
    return { error: 'BAD_REQUEST' };
  }
  if (typeof json === 'object' && json !== null && 'v' in json && json.v !== PROTOCOL_VERSION) {
    return { error: 'UNSUPPORTED_VERSION' };
  }
  const result = clientEventSchema.safeParse(json);
  return result.success ? { event: result.data } : { error: 'BAD_REQUEST' };
}

function readAttachment(ws: WebSocket): Attachment | null {
  const result = attachmentSchema.safeParse(ws.deserializeAttachment());
  return result.success ? result.data : null;
}

function errorEvent(code: ErrorCode): ServerEvent {
  return serverEvent('error', { code, message: ERROR_MESSAGES[code] });
}

/** Un socket puede cerrarse entre que se lista y se usa; eso no debe afectar a los demás. */
function sendTo(ws: WebSocket, event: ServerEvent | string): void {
  try {
    ws.send(typeof event === 'string' ? event : JSON.stringify(event));
  } catch {
    // Ya cerrado: `webSocketClose` se ocupa del jugador.
  }
}

function closeSocket(ws: WebSocket, code: number, reason: string): void {
  try {
    ws.close(code, reason);
  } catch {
    // Ya cerrado.
  }
}
