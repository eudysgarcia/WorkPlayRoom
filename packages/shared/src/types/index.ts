import type { Cell, Word } from '@sopa/engine';
import type { GameMode, RoomConfig } from '../schemas';

export const ROOM_STATUSES = ['WAITING', 'READY', 'COUNTDOWN', 'PLAYING', 'FINISHED', 'CANCELLED'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

export type PlayerStatus = 'active' | 'finished' | 'abandoned';

/** Lo que cualquier participante puede ver de los demás. Nunca incluye tableros ni posiciones. */
export interface PlayerView {
  id: string;
  nickname: string;
  avatar: number;
  ready: boolean;
  connected: boolean;
  status: PlayerStatus;
  found: number;
  score: number;
  wantsRematch: boolean;
}

export interface ResultRow {
  playerId: string;
  nickname: string;
  avatar: number;
  position: number;
  score: number;
  found: number;
  total: number;
  /** Tiempo hasta completar (carrera) o hasta alcanzar la puntuación final. */
  elapsedMs: number;
  completed: boolean;
  abandoned: boolean;
}

export type FinishReason = 'completed' | 'time' | 'abandoned';

export interface GameResults {
  gameId: string;
  mode: GameMode;
  reason: FinishReason;
  rows: ResultRow[];
  finishedAt: number;
}

export interface RoomView {
  code: string;
  name: string;
  status: RoomStatus;
  hostId: string | null;
  config: RoomConfig;
  players: PlayerView[];
  results: GameResults | null;
  /** Momento en que se cierra la sala terminada. */
  closesAt: number | null;
}

export interface FoundWord {
  letters: string;
  start: Cell;
  end: Cell;
  points: number;
}

/** El tablero propio: letras y lista de palabras, sin la solución. */
export interface PlayerGameView {
  gameId: string;
  mode: GameMode;
  size: number;
  rows: readonly string[];
  words: readonly Word[];
  startedAt: number;
  endsAt: number;
  found: FoundWord[];
  score: number;
  finishedElapsedMs: number | null;
}

export interface RoomPreview {
  code: string;
  name: string;
  hostName: string | null;
  players: number;
  maxPlayers: number;
  status: RoomStatus;
  config: RoomConfig;
  /** Avatares de quienes ya están dentro. */
  avatars: number[];
  /** `null` si se puede entrar. */
  blocked: 'ROOM_FULL' | 'GAME_IN_PROGRESS' | 'KICKED' | null;
}

export interface SessionResponse {
  playerId: string;
  token: string;
}

export interface HistoryEntry {
  gameId: string;
  mode: GameMode;
  difficulty: string;
  theme: string;
  finishedAt: number;
  position: number;
  players: number;
  score: number;
  elapsedMs: number;
  wordsFound: number;
  wordsTotal: number;
  abandoned: boolean;
}

export interface MultiplayerStats {
  games: number;
  wins: number;
  losses: number;
  bestScore: number | null;
  bestRaceMs: number | null;
  history: HistoryEntry[];
}
