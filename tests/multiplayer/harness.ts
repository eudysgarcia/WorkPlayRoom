import { findOccurrences } from '@sopa/engine';
import { DIFFICULTY_PRESETS, PROTOCOL_VERSION, WS_AUTH_PREFIX, WS_SUBPROTOCOL } from '@sopa/shared';
import type {
  ClientEventType, ClientPayload, PlayerGameView, RoomConfig, ServerEvent, SopaGameView, SopaRoomConfig, SuquikaGameView, ServerEventMap, ServerEventType, SessionResponse,
} from '@sopa/shared';
import { execFile, spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const BACKEND = path.resolve(import.meta.dirname, '../../apps/backend');
const WRANGLER = path.join(BACKEND, 'node_modules/.bin/wrangler');
export const ORIGIN = 'http://localhost:5173';
const run = promisify(execFile);
const childEnv = { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1' };

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => (typeof address === 'object' && address ? resolve(address.port) : reject(new Error('sin puerto'))));
    });
  });
}

export interface ServerOptions {
  vars?: Record<string, string>;
  /** Conserva los límites de peticiones reales. */
  realLimits?: boolean;
  port?: number;
}

/** Backend real (`wrangler dev`) con base de datos y almacenamiento propios y desechables. */
export class TestServer {
  private child: ChildProcess | null = null;
  private log = '';
  private constructor(
    readonly port: number,
    readonly stateDir: string,
    private readonly configPath: string,
  ) {}

  static async start({ vars = {}, realLimits = false, port: fixedPort }: ServerOptions = {}): Promise<TestServer> {
    const port = fixedPort ?? (await freePort());
    let toml = await readFile(path.join(BACKEND, 'wrangler.toml'), 'utf8');
    if (!realLimits) toml = toml.replaceAll(/limit = \d+/g, 'limit = 100000');
    const all = { COUNTDOWN_MS: '300', ...vars };
    for (const [key, value] of Object.entries(all)) {
      const line = `${key} = "${value}"`;
      const existing = new RegExp(`^${key} = .*$`, 'm');
      toml = existing.test(toml) ? toml.replace(existing, line) : toml.replace('[vars]', `[vars]\n${line}`);
    }
    // Junto al original, para que las rutas relativas sigan valiendo. Ignorado por Git.
    const configPath = path.join(BACKEND, `wrangler.test-${port}.toml`);
    await writeFile(configPath, toml);
    const server = new TestServer(port, await mkdtemp(path.join(tmpdir(), 'sopa-boba-')), configPath);
    await server.sql(['migrations', 'apply', 'sopa-boba']);
    await server.boot();
    return server;
  }

  private sql(args: string[]) {
    return run(WRANGLER, ['d1', ...args, '--local', '--persist-to', this.stateDir, '-c', this.configPath], { cwd: BACKEND, env: childEnv });
  }

  async query<T>(statement: string): Promise<T[]> {
    const { stdout } = await this.sql(['execute', 'sopa-boba', '--json', '--command', statement]);
    const parsed = JSON.parse(stdout.slice(stdout.indexOf('['))) as { results: T[] }[];
    return parsed[0]?.results ?? [];
  }

  async boot(): Promise<void> {
    const inspector = await freePort();
    this.child = spawn(
      WRANGLER,
      ['dev', '-c', this.configPath, '--port', String(this.port), '--inspector-port', String(inspector), '--persist-to', this.stateDir],
      { cwd: BACKEND, env: childEnv, detached: true },
    );
    const collect = (d: Buffer): void => void (this.log += d.toString());
    this.child.stdout?.on('data', collect);
    this.child.stderr?.on('data', collect);
    for (let i = 0; i < 200; i++) {
      const ok = await fetch(`${this.url}/api/health`).then((r) => r.ok, () => false);
      if (ok) return;
      await sleep(100);
    }
    throw new Error(`El backend no arrancó:\n${this.log}`);
  }

  /** Detiene solo el grupo de procesos que inició esta instancia. */
  async halt(): Promise<void> {
    const { child } = this;
    if (!child?.pid) return;
    const gone = new Promise((r) => child.once('exit', r));
    process.kill(-child.pid, 'SIGTERM');
    await gone;
    this.child = null;
  }

  async stop(): Promise<void> {
    await this.halt();
    await rm(this.stateDir, { recursive: true, force: true });
    await rm(this.configPath, { force: true });
  }

  get url(): string {
    return `http://127.0.0.1:${this.port}`;
  }

  async api(method: string, route: string, body?: unknown, token?: string, headers: Record<string, string> = {}): Promise<Response> {
    return fetch(`${this.url}${route}`, {
      method,
      headers: { origin: ORIGIN, 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...headers },
      ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    });
  }

  async session(nickname: string, avatar = 0): Promise<SessionResponse> {
    const res = await this.api('POST', '/api/session', { nickname, avatar });
    if (res.status !== 201) throw new Error(`sesión: ${res.status}`);
    return (await res.json()) as SessionResponse;
  }

  async createRoom(token: string, config: TestConfig = {}): Promise<string> {
    const res = await this.api('POST', '/api/rooms', { name: 'Sala de prueba', config: config.game && config.game !== 'sopa-boba' ? config : roomConfig(config) }, token);
    if (res.status !== 201) throw new Error(`sala: ${res.status} ${await res.text()}`);
    return ((await res.json()) as { code: string }).code;
  }

  /** Crea la sala y mete a `count` jugadores ya listos. */
  async lobby(count: number, config: TestConfig = {}): Promise<{ code: string; players: TestPlayer[] }> {
    const sessions = await Promise.all(Array.from({ length: count }, (_, i) => this.session(`Jugador ${i + 1}`, i)));
    const host = sessions[0];
    if (!host) throw new Error('sin anfitrión');
    const code = await this.createRoom(host.token, config);
    // En orden: el liderazgo se hereda por orden de llegada y las pruebas dependen de él.
    const players: TestPlayer[] = [];
    for (const s of sessions) players.push(await TestPlayer.join(this, code, s));
    for (const p of players.slice(1)) p.send('player:ready', {});
    await players[0]?.until((p) => p.room?.status === 'READY');
    return { code, players };
  }
}

type TestConfig = Partial<SopaRoomConfig> | Exclude<RoomConfig, SopaRoomConfig>;

export function sopaView(view: PlayerGameView): SopaGameView {
  if (view.game !== 'sopa-boba') throw new Error('no es Sopa Boba');
  return view;
}

export function roomConfig(overrides: Partial<SopaRoomConfig> = {}): SopaRoomConfig {
  const { size, wordCount, directions } = DIFFICULTY_PRESETS.facil;
  return {
    game: 'sopa-boba', mode: 'race', difficulty: 'facil', theme: 'todas', size, wordCount, directions: [...directions], durationSec: 180, maxPlayers: 8,
    ...overrides,
  };
}

export const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export class TestPlayer {
  readonly events: ServerEvent[] = [];
  room: ServerEventMap['room:update']['room'] | null = null;
  game: SopaGameView | null = null;
  sudoku: SuquikaGameView | null = null;
  /** La partida tal como llega, sea del juego que sea. */
  view: PlayerGameView | null = null;
  closeCode: number | null = null;
  private nextSelection = 1;
  private constructor(readonly ws: WebSocket, readonly session: SessionResponse) {}

  static async connect(server: TestServer, code: string, session: SessionResponse, origin = ORIGIN): Promise<TestPlayer> {
    const ws = new WebSocket(`ws://127.0.0.1:${server.port}/api/rooms/${code}/ws`, {
      protocols: [WS_SUBPROTOCOL, WS_AUTH_PREFIX + session.token],
      headers: { origin },
    } as unknown as string[]);
    const player = new TestPlayer(ws, session);
    ws.addEventListener('message', (m) => player.receive(String(m.data)));
    ws.addEventListener('close', (e) => void (player.closeCode = e.code));
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('conexión rechazada')), { once: true });
    });
    return player;
  }

  static async join(server: TestServer, code: string, session: SessionResponse): Promise<TestPlayer> {
    const player = await TestPlayer.connect(server, code, session);
    player.send('room:join', {});
    await player.next('session:resume');
    return player;
  }

  get id(): string {
    return this.session.playerId;
  }

  private receive(text: string): void {
    if (text === 'pong') return;
    const event = JSON.parse(text) as ServerEvent;
    if (event.type === 'room:update' || event.type === 'session:resume') this.room = event.payload.room;
    if (event.type === 'game:start' || event.type === 'game:view' || event.type === 'session:resume') {
      const { game } = event.payload;
      this.view = game;
      this.game = game?.game === 'sopa-boba' ? game : null;
      this.sudoku = game?.game === 'suquika' ? game : null;
    }
    this.events.push(event);
  }

  raw(data: string): void {
    this.ws.send(data);
  }

  send<T extends ClientEventType>(type: T, payload: ClientPayload<T>): void {
    this.raw(JSON.stringify({ v: PROTOCOL_VERSION, type, payload }));
  }

  async until(check: (p: this) => boolean, timeout = 15_000): Promise<void> {
    const limit = Date.now() + timeout;
    while (!check(this)) {
      if (Date.now() > limit) {
        throw new Error(`Tiempo agotado (${this.id}); estado ${this.room?.status}, eventos: ${this.events.map((e) => e.type).join(', ')}`);
      }
      await sleep(10);
    }
  }

  all<T extends ServerEventType>(type: T): ServerEventMap[T][] {
    return this.events.filter((e) => e.type === type).map((e) => e.payload as ServerEventMap[T]);
  }

  /** Espera el enésimo evento de un tipo (por defecto, el primero). */
  async next<T extends ServerEventType>(type: T, nth = 1): Promise<ServerEventMap[T]> {
    await this.until(() => this.all(type).length >= nth);
    return this.all(type)[nth - 1] as ServerEventMap[T];
  }

  /** Resuelve el tablero propio leyendo las letras, como haría una persona. */
  solve(): { letters: string; start: { row: number; col: number }; end: { row: number; col: number } }[] {
    const { game } = this;
    if (!game) throw new Error('sin partida');
    return game.words.map(({ letters }) => {
      const hit = findOccurrences(game.rows, letters)[0];
      if (!hit) throw new Error(`${letters} no está`);
      return { letters, start: hit.start, end: hit.end };
    });
  }

  select(start: { row: number; col: number }, end: { row: number; col: number }): number {
    const selectionId = this.nextSelection++;
    this.send('game:select', { selectionId, start, end });
    return selectionId;
  }

  async finish(count = Infinity): Promise<void> {
    const pending = this.solve().filter((w) => !this.game?.found.some((f) => f.letters === w.letters)).slice(0, count);
    for (const w of pending) {
      this.select(w.start, w.end);
      await sleep(100); // por debajo del límite de mensajes
    }
  }

  close(): void {
    this.ws.close();
  }
}

