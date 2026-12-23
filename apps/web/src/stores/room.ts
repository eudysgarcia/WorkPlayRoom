import type { Cell } from '@sopa/engine';
import { ERROR_MESSAGES } from '@sopa/shared';
import type {
  ClientEventType, ClientPayload, PlayerGameView, ProgressRow, RoomView, ServerEvent,
} from '@sopa/shared';
import { create } from 'zustand';
import { api, ApiError } from '../services/api';
import { RoomClient } from '../services/room-client';
import type { ConnectionStatus, EndReason } from '../services/room-client';
import { ensureSession } from '../services/session';
import { playSound } from '../services/sound';
import { toast } from './toasts';

export interface PendingSelection {
  id: number;
  start: Cell;
  end: Cell;
}

interface FloatingReaction {
  id: number;
  playerId: string;
  emoji: string;
}

interface RoomStoreState {
  code: string | null;
  connection: ConnectionStatus | null;
  ended: EndReason | null;
  you: string | null;
  room: RoomView | null;
  game: PlayerGameView | null;
  startsAt: number | null;
  /** Hora del servidor menos hora local. */
  clockOffset: number;
  pending: PendingSelection[];
  reactions: FloatingReaction[];
}

const INITIAL: RoomStoreState = {
  code: null, connection: null, ended: null, you: null, room: null, game: null, startsAt: null, clockOffset: 0, pending: [], reactions: [],
};

export const useRoom = create<RoomStoreState>()(() => INITIAL);

let client: RoomClient | null = null;
let connectionId = 0;
let nextId = 1;

export async function connectRoom(code: string): Promise<void> {
  disconnectRoom();
  const id = ++connectionId;
  useRoom.setState({ ...INITIAL, code, connection: 'connecting' });
  try {
    const { token } = await ensureSession();
    if (id !== connectionId) return;
    client = new RoomClient(code, token, {
      onStatus: (connection) => useRoom.setState({ connection }),
      onEnd: (ended) => useRoom.setState({ ended, connection: null }),
      onEvent: handleEvent,
      probe: async () => {
        try {
          return (await api.previewRoom(code, token)).blocked;
        } catch (error) {
          return error instanceof ApiError && error.code === 'ROOM_NOT_FOUND' ? 'ROOM_NOT_FOUND' : null;
        }
      },
    });
  } catch (error) {
    if (id !== connectionId) return;
    const ended = error instanceof ApiError && error.code !== 'NETWORK' ? error.code : 'failed';
    useRoom.setState({ ended, connection: null });
  }
}

export function disconnectRoom(): void {
  connectionId++;
  client?.dispose();
  client = null;
  useRoom.setState(INITIAL);
}

export function sendRoom<T extends ClientEventType>(type: T, payload: ClientPayload<T>): void {
  if (!client?.send(type, payload)) toast('Sin conexión. Reintentando…', 'bad');
}

export function sendSelection(start: Cell, end: Cell): void {
  const id = nextId++;
  if (!client?.send('game:select', { selectionId: id, start, end })) {
    toast('Sin conexión. Esa palabra no se envió.', 'bad');
    return;
  }
  useRoom.setState((s) => ({ pending: [...s.pending, { id, start, end }] }));
}

const syncClock = (serverNow: number): number => serverNow - Date.now();

function mergeProgress(room: RoomView, rows: readonly ProgressRow[]): RoomView {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return { ...room, players: room.players.map((p) => ({ ...p, ...byId.get(p.id) })) };
}

function handleEvent(event: ServerEvent): void {
  const { getState, setState } = useRoom;
  switch (event.type) {
    case 'session:resume': {
      const { you, room, game, startsAt, serverNow } = event.payload;
      setState({ you, room, game, startsAt, clockOffset: syncClock(serverNow), pending: [] });
      break;
    }
    case 'room:update': {
      const { room } = event.payload;
      setState({ room, ...((room.status === 'WAITING' || room.status === 'READY') && { game: null, startsAt: null, pending: [] }) });
      break;
    }
    case 'game:countdown':
      setState({ startsAt: event.payload.startsAt, clockOffset: syncClock(event.payload.serverNow), game: null });
      break;
    case 'game:start':
      setState({ game: event.payload.game, clockOffset: syncClock(event.payload.serverNow), startsAt: null, pending: [] });
      playSound('start');
      break;
    case 'game:word-found': {
      const { selectionId, word, score } = event.payload;
      setState((s) => ({
        pending: s.pending.filter((p) => p.id !== selectionId),
        game: s.game && { ...s.game, score, found: [...s.game.found.filter((f) => f.letters !== word.letters), word] },
      }));
      break;
    }
    case 'game:select':
      setState((s) => ({ pending: s.pending.filter((p) => p.id !== event.payload.selectionId) }));
      break;
    case 'game:progress':
      setState((s) => ({ room: s.room && mergeProgress(s.room, event.payload.players) }));
      break;
    case 'game:player-finished': {
      const { playerId, elapsedMs, position } = event.payload;
      const { you, room } = getState();
      if (playerId === you) setState((s) => ({ game: s.game && { ...s.game, finishedElapsedMs: elapsedMs } }));
      else {
        const name = room?.players.find((p) => p.id === playerId)?.nickname;
        toast(`${name ?? 'Alguien'} terminó${position === 1 ? ' en primer lugar' : ''}`);
      }
      break;
    }
    case 'game:results':
      setState((s) => ({ room: s.room && { ...s.room, results: event.payload.results, status: 'FINISHED' } }));
      if (event.payload.results.rows.some((r) => r.playerId === getState().you && r.position === 1 && !r.abandoned)) playSound('win');
      break;
    case 'reaction': {
      const id = nextId++;
      setState((s) => ({ reactions: [...s.reactions.slice(-7), { id, ...event.payload }] }));
      setTimeout(() => setState((s) => ({ reactions: s.reactions.filter((r) => r.id !== id) })), 2400);
      break;
    }
    case 'error':
      // Antes de entrar, el cierre que sigue muestra el motivo en pantalla.
      if (getState().room) toast(ERROR_MESSAGES[event.payload.code], 'bad');
      break;
    case 'room:closed':
    case 'player:connected':
    case 'player:disconnected':
    case 'room:rematch':
    case 'game:finish':
      // El estado resultante llega en `room:update` y en el cierre del socket.
      break;
  }
}
