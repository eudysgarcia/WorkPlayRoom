import type { BingoCard } from '@sopa/bingo-engine';
import { upgradeMatch } from '@sopa/domino-engine';
import type { Match } from '@sopa/domino-engine';
import type { CrosswordPuzzle } from '@sopa/crossword-engine';
import type { Board, Word } from '@sopa/engine';
import type { SlideRun } from '@sopa/fifteen-engine';
import { roomConfigSchema } from '@sopa/shared';
import type { FoundWord, GameResults, PlacedDigit, PlayerStatus, RoomConfig, RoomMusic, RoomStatus, StopPhase } from '@sopa/shared';
import type { StopPoints } from '@sopa/stop-game-engine';
import type { SudokuBoard } from '@sopa/sudoku-engine';

export interface PlayerState {
  id: string;
  nickname: string;
  avatar: number;
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  status: PlayerStatus;
  /** Sopa Boba: palabras halladas. */
  found: FoundWord[];
  /** Suquika: casillas resueltas. */
  placed: PlacedDigit[];
  /** Suquika: errores cometidos. */
  missed: PlacedDigit[];
  /** Cruzao: entradas resueltas. */
  solved: number[];
  /** Termine: respuestas con puntos de las rondas cerradas. Bingo: casillas de la figura. Quince: fichas en su sitio, que también puede bajar. Dominó: puntos de la pareja. */
  valid: number;
  score: number;
  /** Milisegundos de partida en los que logró su último acierto. */
  lastFoundMs: number;
  finishedMs: number | null;
  wantsRematch: boolean;
}

/** Termine: la ronda en curso. */
export interface StopState {
  /** Una por ronda, elegidas al empezar. */
  letters: string[];
  /** Desde 0. */
  round: number;
  phase: StopPhase;
  phaseEndsAt: number;
  answers: Record<string, string[]>;
  done: string[];
  ready: string[];
  stoppedBy: string | null;
  /** `jugador:categoría` → puntos que le puso la sala. */
  marks: Record<string, { points: StopPoints; by: string }>;
  /** Quienes puntuaron en esta ronda, desde que acaba la revisión. */
  scored: string[] | null;
}

export interface BingoState {
  order: number[];
  /** Cuántas bolas han salido. */
  drawn: number;
  nextBallAt: number;
  /** Casillas marcadas por jugador. */
  marked: Record<string, number[]>;
  /** Tras cantar en falso: número de bola a partir del cual puede volver a cantar. */
  blockedUntil: Record<string, number>;
}

export interface DominoState {
  match: Match;
  /** Con qué se baraja. Solo lo conoce el servidor. */
  shuffle: string;
  /** Jugador de cada asiento; `null` es la máquina. */
  seats: (string | null)[];
  /** Cuándo toca hacer lo siguiente: jugar la máquina, pasar, repartir o jugar por quien no llegó a tiempo. */
  dueAt: number;
}

export interface GameState {
  id: string;
  seed: string;
  /** Sopa Boba: las mismas para todos. Vacía en los demás juegos. */
  words: Word[];
  /** Palabras, casillas o respuestas posibles. */
  total: number;
  startsAt: number;
  stop: StopState | null;
  bingo: BingoState | null;
  /** Quince: el tablero de cada jugador. */
  slides: Record<string, SlideRun> | null;
  domino: DominoState | null;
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
  music: RoomMusic | null;
  /** Pistas de Cruzao que ya salieron en esta sala, de la más antigua a la más reciente. */
  seenClues: string[];
}

export type GameBoard = Board | SudokuBoard | CrosswordPuzzle | BingoCard;
/** Tableros por jugador. Se guardan aparte: no cambian durante la partida. */
export type BoardMap = Record<string, GameBoard>;

export const isSudoku = (board: GameBoard): board is SudokuBoard => 'puzzle' in board;
export const isCrossword = (board: GameBoard): board is CrosswordPuzzle => 'entries' in board;

export const isBingo = (board: GameBoard): board is BingoCard => 'card' in board;

/** Aciertos de cualquiera de los juegos: en cada partida solo se usa uno de los contadores. */
export const progressOf = (p: PlayerState): number => p.found.length + p.placed.length + p.solved.length + p.valid;

/** Completa las salas guardadas antes de que hubiera varios juegos. */
export function upgradeState(state: RoomState): RoomState {
  state.config = roomConfigSchema.parse(state.config);
  state.music ??= null;
  state.seenClues ??= [];
  for (const p of state.players) {
    p.placed ??= [];
    p.missed ??= [];
    p.solved ??= [];
    p.valid ??= 0;
  }
  if (state.game) {
    state.game.total ??= state.game.words.length;
    state.game.stop ??= null;
    state.game.bingo ??= null;
    state.game.slides ??= null;
    state.game.domino ??= null;
    if (state.game.domino) state.game.domino.match = upgradeMatch(state.game.domino.match);
  }
  return state;
}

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

