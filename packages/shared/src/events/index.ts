import { STOP_POINTS } from '@sopa/stop-game-engine';
import { z } from 'zod';
import { PROTOCOL_VERSION, SLIDE_BATCH_MAX, SLIDE_LAST_CELL } from '../constants';
import { answersSchema, cellSchema, reactionSchema, roomConfigSchema, roomNameSchema } from '../schemas';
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
  event('game:place', z.object({ cell: z.number().int().min(0).max(80), digit: z.number().int().min(1).max(9) })),
  event('game:word', z.object({ entry: z.number().int().min(0).max(63), letters: z.string().max(20).regex(/^[A-ZÑ]+$/) })),
  event('stop:answers', z.object({ round: z.number().int().min(1).max(20), answers: answersSchema })),
  /** `pass`: cierra la hoja con huecos, sin poner en marcha el conteo. */
  event('stop:done', z.object({ round: z.number().int().min(1).max(20), answers: answersSchema, pass: z.boolean().optional() })),
  event('stop:mark', z.object({ round: z.number().int().min(1).max(20), playerId: z.uuid(), category: z.number().int().min(0).max(9), points: z.literal(STOP_POINTS) })),
  event('stop:next', z.object({ round: z.number().int().min(1).max(20), phase: z.enum(['review', 'scores']) })),
  event('bingo:mark', z.object({ cell: z.number().int().min(0).max(24) })),
  event('bingo:claim', empty),
  /** Casillas tocadas, en orden. `from`: cuántas había tocado antes. */
  event('quince:move', z.object({ from: z.number().int().min(0).max(1_000_000), cells: z.array(z.number().int().min(0).max(SLIDE_LAST_CELL)).min(1).max(SLIDE_BATCH_MAX) })),
  event('domino:play', z.object({ tile: z.number().int().min(0).max(27), end: z.enum(['left', 'right', 'up', 'down']) })),
  /** Solo el anfitrión. `null` la quita. */
  event('room:music', z.object({ track: z.number().int().min(0).max(99).nullable() })),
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
  BOARD_GENERATION: 'No se pudieron armar tableros equilibrados. Inténtalo otra vez o cambia la partida.',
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
  /** Respuesta a `game:place`. `ignored`: ya estaba resuelta, repite un error ya contado o la partida acabó. */
  'game:placed': {
    cell: number; digit: number; outcome: 'correct' | 'wrong' | 'ignored'; score: number; mistakes: number;
  };
  /** Respuesta a `game:word`. `ignored`: ya estaba resuelta, no encaja o la partida acabó. */
  'game:word-checked': { entry: number; letters: string; outcome: 'correct' | 'wrong' | 'ignored'; score: number };
  /** Termine, Bingo y Dominó: la partida vista por esta persona, cada vez que cambia algo que debe ver. Quince: solo si sus toques no cuadran con el servidor. */
  'game:view': { game: PlayerGameView; serverNow: number };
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
