import type { SlideSize, Tiles } from '@sopa/fifteen-engine';
import type { TableView } from '@sopa/domino-engine';
import type { BingoPattern } from '@sopa/bingo-engine';
import type { CrosswordView } from '@sopa/crossword-engine';
import type { Cell, Word } from '@sopa/engine';
import type { StopPoints } from '@sopa/stop-game-engine';
import type { GameMode, RoomConfig } from '../schemas';

export const ROOM_STATUSES = ['WAITING', 'READY', 'COUNTDOWN', 'PLAYING', 'FINISHED', 'CANCELLED'] as const;
export type RoomStatus = (typeof ROOM_STATUSES)[number];

/** `out`: agotó sus oportunidades de error. */
export type PlayerStatus = 'active' | 'finished' | 'out' | 'abandoned';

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
  /** Agotó sus oportunidades de error. */
  out: boolean;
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
  /** Dominó: la bachata que suena para toda la sala. */
  music: RoomMusic | null;
}

/** Qué canción de la lista se puso y a qué hora del servidor empezó. Con eso, cada equipo sabe por dónde va. */
export interface RoomMusic {
  track: number;
  startedAt: number;
}

export interface FoundWord {
  letters: string;
  start: Cell;
  end: Cell;
  points: number;
}

interface GameViewBase {
  gameId: string;
  mode: GameMode;
  startedAt: number;
  endsAt: number;
  score: number;
  finishedElapsedMs: number | null;
}

/** El tablero propio: letras y lista de palabras, sin la solución. */
export interface SopaGameView extends GameViewBase {
  game: 'sopa-boba';
  size: number;
  rows: readonly string[];
  words: readonly Word[];
  found: FoundWord[];
}

export interface PlacedDigit {
  /** De 0 a 80, fila a fila. */
  cell: number;
  digit: number;
}

/** El sudoku propio, sin la solución. */
export interface SuquikaGameView extends GameViewBase {
  game: 'suquika';
  /** 81 cifras; `0` es una casilla por resolver. */
  puzzle: string;
  placed: PlacedDigit[];
  /** Entradas equivocadas: cada una consumió una oportunidad y repetirla no gasta otra. */
  missed: PlacedDigit[];
}

export interface SolvedWord {
  /** `id` de la entrada. */
  entry: number;
  answer: string;
}

/** El crucigrama propio. Solo lleva las respuestas de las palabras que ya resolvió. */
export interface CruzaoGameView extends GameViewBase {
  game: 'cruzao';
  puzzle: CrosswordView;
  solved: SolvedWord[];
}

/** `letter`: se anuncia la letra. `closing`: alguien terminó. `review`: la sala puntúa cada respuesta. */
export type StopPhase = 'letter' | 'writing' | 'closing' | 'review' | 'scores';

export interface SheetAnswer {
  text: string;
  /** `null` mientras nadie la haya puntuado. Una respuesta en blanco vale siempre 0. */
  points: StopPoints | null;
  /** Quién puso esos puntos. */
  markedBy: string | null;
}

export interface StopSheet {
  playerId: string;
  nickname: string;
  avatar: number;
  answers: SheetAnswer[];
}

export interface TermineGameView extends GameViewBase {
  game: 'termine';
  /** Desde 1. */
  round: number;
  rounds: number;
  phase: StopPhase;
  letter: string;
  phaseEndsAt: number;
  categories: string[];
  /** Solo las propias, hasta que se cierra la ronda. */
  answers: string[];
  stoppedBy: string | null;
  /** Quienes ya cerraron su hoja. */
  done: string[];
  /** Quienes ya quieren pasar a lo siguiente. */
  ready: string[];
  /** Las hojas de todos, solo con la ronda cerrada. */
  sheets: StopSheet[] | null;
}

/** El cartón propio y las bolas que ya salieron. Las que faltan solo las conoce el servidor. */
export interface BingoGameView extends GameViewBase {
  game: 'bingo';
  /** 25 números, fila a fila; `0` es la casilla libre. */
  card: readonly number[];
  pattern: BingoPattern;
  called: number[];
  nextBallAt: number;
  /** Casillas marcadas. */
  marked: number[];
  /** Bolas que faltan para poder volver a cantar tras hacerlo en falso. */
  blockedFor: number;
}

export interface QuinceGameView extends GameViewBase {
  game: 'quince';
  size: SlideSize;
  /** Fila a fila; `0` es el hueco. */
  tiles: Tiles;
  /** Casillas tocadas hasta ahora. */
  taps: number;
  /** Fichas desplazadas. */
  moves: number;
}

export interface DominoSeat {
  /** `null`: la silla es de la máquina desde el principio. */
  playerId: string | null;
  nickname: string;
  avatar: number;
  /** Juega la máquina: silla vacía o persona que se fue. */
  bot: boolean;
}

/** La mesa vista desde la silla propia. Las fichas ajenas solo se envían al terminar la mano. */
export interface DominoGameView extends GameViewBase {
  game: 'domino';
  table: TableView;
  /** Por asiento. */
  seats: DominoSeat[];
  /** Hasta cuándo puede pensar quien juega. `null` si no hay que decidir nada. */
  turnEndsAt: number | null;
  /** Cuándo se reparte la siguiente mano o se cierra la partida. */
  nextHandAt: number | null;
}

export type PlayerGameView = SopaGameView | SuquikaGameView | CruzaoGameView | TermineGameView | BingoGameView | QuinceGameView | DominoGameView;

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

export interface DailyRankingRow {
  position: number;
  nickname: string;
  avatar: number;
  score: number;
  elapsedMs: number;
  you: boolean;
}

export interface DailyAttempt {
  startedAt: number;
  finishedAt: number | null;
  elapsedMs: number | null;
  score: number | null;
}

export interface DailyRanking {
  /** Fecha UTC. */
  day: string;
  serverNow: number;
  players: number;
  rows: DailyRankingRow[];
  mine: (DailyAttempt & { position: number | null }) | null;
}

export type DailyChallenge =
  | { game: 'cruzao'; puzzle: CrosswordView }
  | { game: 'termine'; letter: string; categories: string[]; durationSec: number };

export interface DailyStart {
  day: string;
  serverNow: number;
  attempt: DailyAttempt;
  challenge: DailyChallenge;
}

/** `accepted: false`: en Cruzao, todavía hay algo mal y el intento sigue abierto. */
export interface DailySubmit {
  accepted: boolean;
  attempt: DailyAttempt;
}
