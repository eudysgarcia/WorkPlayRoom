import { z } from 'zod';
import { PROTOCOL_VERSION } from '../constants';
import { cellSchema, reactionSchema, roomConfigSchema, roomNameSchema } from '../schemas';
import type { FinishReason, FoundWord, GameResults, PlayerGameView, PlayerView, RoomView } from '../types';

const empty = z.object({}).default({});

const event = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({ v: z.literal(PROTOCOL_VERSION), type: z.literal(type), payload });

/** Mensajes del cliente. `room:create` viaja por HTTP (POST /api/rooms) porque aún no hay sala. */
export const clientEventSchema = z.discriminatedUnion('type', [
  event('room:join', empty),
  event('session:resume', empty),
  event('room:leave', empty),
  event('room:update', z.object({ name: roomNameSchema.optional(), config: roomConfigSchema.optional() })),
  event('room:kick', z.object({ playerId: z.uuid() })),
  event('room:rematch', empty),
  event('player:ready', empty),
  event('player:unready', empty),
  event('game:start', empty),
  event('game:select', z.object({ selectionId: z.number().int().min(0).max(1_000_000), start: cellSchema, end: cellSchema })),
  event('reaction:send', z.object({ emoji: reactionSchema })),
]);
export type ClientEvent = z.infer<typeof clientEventSchema>;
export type ClientEventType = ClientEvent['type'];
export type ClientPayload<T extends ClientEventType> = Extract<ClientEvent, { type: T }>['payload'];

export type SelectRejection =
  | 'OUT_OF_BOUNDS' | 'NOT_ALIGNED' | 'NOT_A_WORD' | 'ALREADY_FOUND' | 'DIRECTION_NOT_ALLOWED' | 'NOT_PLAYING';

export const ERROR_MESSAGES = {
  BAD_REQUEST: 'No entendimos esa petición.',
  UNSUPPORTED_VERSION: 'Hay una versión nueva del juego. Recarga la página.',
  UNAUTHORIZED: 'Tu sesión no es válida. Vuelve a entrar.',
  FORBIDDEN_ORIGIN: 'Este sitio no tiene permiso para usar el servidor.',
  RATE_LIMITED: 'Vas muy rápido. Espera un momento e inténtalo otra vez.',
  ROOM_NOT_FOUND: 'No existe ninguna sala con ese código, o ya se cerró.',
  ROOM_FULL: 'La sala está llena.',
  GAME_IN_PROGRESS: 'La partida ya empezó. Podrás entrar cuando vuelvan a la sala de espera.',
  KICKED: 'El anfitrión te sacó de esta sala.',
  NOT_HOST: 'Solo el anfitrión puede hacer eso.',
  NOT_READY: 'Faltan jugadores por marcar que están listos.',
  INVALID_STATE: 'Eso no se puede hacer en este momento.',
  BOARD_GENERATION: 'No se pudieron armar tableros equilibrados. Prueba con menos palabras, más direcciones o un tablero mayor.',
  INTERNAL: 'Algo falló en el servidor. Inténtalo otra vez.',
} as const;
export type ErrorCode = keyof typeof ERROR_MESSAGES;

export interface ProgressRow {
  id: string;
  found: number;
  score: number;
  status: PlayerView['status'];
}

export interface ServerEventMap {
  /** Instantánea personal: respuesta a `room:join` y `session:resume`. */
  'session:resume': { you: string; room: RoomView; game: PlayerGameView | null; startsAt: number | null; serverNow: number };
  'room:update': { room: RoomView };
  'room:closed': { reason: 'expired' | 'empty' | 'kicked' };
  'player:connected': { playerId: string };
  'player:disconnected': { playerId: string; graceMs: number };
  'game:countdown': { startsAt: number; serverNow: number };
  'game:start': { game: PlayerGameView; serverNow: number };
  'game:select': { selectionId: number; accepted: false; reason: SelectRejection };
  'game:word-found': { selectionId: number; word: FoundWord; score: number; found: number };
  'game:progress': { players: ProgressRow[] };
  'game:player-finished': { playerId: string; elapsedMs: number; position: number };
  'game:finish': { reason: FinishReason };
  'game:results': { results: GameResults };
  'room:rematch': { playerId: string; accepted: boolean };
  reaction: { playerId: string; emoji: string };
  error: { code: ErrorCode; message: string };
}
export type ServerEventType = keyof ServerEventMap;
export type ServerEvent = {
  [T in ServerEventType]: { v: typeof PROTOCOL_VERSION; type: T; payload: ServerEventMap[T] };
}[ServerEventType];

export function serverEvent<T extends ServerEventType>(type: T, payload: ServerEventMap[T]): ServerEvent {
  return { v: PROTOCOL_VERSION, type, payload } as ServerEvent;
}

/** Códigos de cierre propios (4000–4999). */
export const CLOSE_CODES = { replaced: 4001, left: 4002, closed: 4003, rejected: 4004, abuse: 4008 } as const;

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string };
}
