import type { Board, Word } from '@sopa/engine';
import type { FoundWord, GameResults, PlayerStatus, RoomConfig, RoomStatus } from '@sopa/shared';

export interface PlayerState {
  id: string;
  nickname: string;
  avatar: number;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  status: PlayerStatus;
  found: FoundWord[];
  score: number;
  /** Milisegundos de partida en los que logró su última palabra. */
  lastFoundMs: number;
  finishedMs: number | null;
  wantsRematch: boolean;
}

export interface GameState {
  id: string;
  seed: string;
  words: Word[];
  startsAt: number;
  startedAt: number | null;
  endsAt: number | null;
  fairnessSpread: number;
  usedFallback: boolean;
}

export interface RoomState {
  code: string;
  name: string;
  status: RoomStatus;
  hostId: string | null;
  config: RoomConfig;
  players: PlayerState[];
  game: GameState | null;
  results: GameResults | null;
  kicked: string[];
  /** Desde cuándo no hay nadie conectado. */
  emptySince: number | null;
  closesAt: number | null;
}

/** Tableros por jugador. Se guardan aparte: no cambian durante la partida. */
export type BoardMap = Record<string, Board>;

const TRANSITIONS: Readonly<Record<RoomStatus, readonly RoomStatus[]>> = {
  WAITING: ['READY', 'CANCELLED'],
  READY: ['WAITING', 'COUNTDOWN', 'CANCELLED'],
  COUNTDOWN: ['PLAYING', 'WAITING', 'CANCELLED'],
  PLAYING: ['FINISHED', 'CANCELLED'],
  FINISHED: ['WAITING', 'CANCELLED'],
  CANCELLED: [],
};

export function canTransition(from: RoomStatus, to: RoomStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function transition(state: RoomState, to: RoomStatus): void {
  if (!canTransition(state.status, to)) {
    throw new Error(`Transición de sala no válida: ${state.status} → ${to}`);
  }
  state.status = to;
}

