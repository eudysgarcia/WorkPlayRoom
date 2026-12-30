import { SLIDE_SIZES } from '@sopa/fifteen-engine';
import type { Direction, ThemeId, WordLevel } from '@sopa/engine';

/** Juegos de WorkPlayRoom. El identificador se guarda en la base de datos y aparece en las rutas. */
export const GAME_IDS = ['sopa-boba', 'suquika', 'cruzao', 'termine', 'bingo', 'quince', 'domino'] as const;
export type GameId = (typeof GAME_IDS)[number];

export const PROTOCOL_VERSION = 1;
export const WS_SUBPROTOCOL = 'sopaboba.v1';
/** Prefijo del subprotocolo que transporta la credencial, para no ponerla en la URL. */
export const WS_AUTH_PREFIX = 'auth.';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const NICKNAME_MAX = 16;
export const ROOM_NAME_MAX = 28;
export const MAX_MESSAGE_BYTES = 2048;

/** Sin 0/O, 1/I/L ni U/V, que se confunden al dictarlos. 29^6 ≈ 594 millones de códigos. */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTWXYZ';
export const ROOM_CODE_LENGTH = 6;

export const AVATAR_COUNT = 12;

export const REACTIONS = ['👏', '😂', '🔥', '😱', '🧋', '🫠'] as const;
export type Reaction = (typeof REACTIONS)[number];

export const SCORE_DURATIONS = [180, 300, 600] as const;

export type Difficulty = 'facil' | 'media' | 'dificil' | 'experto' | 'personalizada';

export interface DifficultyPreset {
  readonly label: string;
  readonly size: number;
  readonly wordCount: number;
  readonly directions: readonly Direction[];
  readonly levels: readonly WordLevel[];
}

export const DIFFICULTY_PRESETS: Readonly<Record<Exclude<Difficulty, 'personalizada'>, DifficultyPreset>> = {
  facil: { label: 'Fácil', size: 8, wordCount: 5, directions: ['E', 'S'], levels: ['facil'] },
  media: { label: 'Media', size: 10, wordCount: 10, directions: ['E', 'S', 'SE', 'NE'], levels: ['facil', 'media'] },
  dificil: { label: 'Difícil', size: 12, wordCount: 12, directions: ['E', 'S', 'SE', 'NE', 'W', 'N'], levels: ['media', 'dificil'] },
  experto: { label: 'Experto', size: 15, wordCount: 20, directions: ['E', 'S', 'SE', 'NE', 'W', 'N', 'NW', 'SW'], levels: ['media', 'dificil'] },
};

export function levelsFor(difficulty: Difficulty): readonly WordLevel[] | undefined {
  return difficulty === 'personalizada' ? undefined : DIFFICULTY_PRESETS[difficulty].levels;
}

export const SUQUIKA_DURATIONS = [300, 600, 900] as const;
/** Por casilla acertada, en sala. */
export const SUQUIKA_POINTS = 10;

export const TERMINE_ROUNDS = [3, 5, 8] as const;
/** 0 es sin tiempo: la ronda dura hasta que alguien termina. */
export const TERMINE_DURATIONS = [0, 60, 90, 120] as const;
/** Margen para los demás desde que alguien pulsa «¡Terminé!». */
export const TERMINE_GRACES = [0, 5, 10] as const;
/** Sin tiempo, desde el primer «¡Terminé!» se cuenta siempre del 1 al 10. */
export const TERMINE_COUNT = 10;
/** Una ronda sin tiempo en la que nadie termina se cierra sola. */
export const TERMINE_UNTIMED_LIMIT_SEC = 600;

/** Segundos entre bola y bola. */
export const BINGO_PACES = [4, 6, 9] as const;

/** Quince: casillas tocadas que caben en un mensaje. */
export const SLIDE_BATCH_MAX = 40;
/** Quince: última casilla del tablero más grande. */
export const SLIDE_LAST_CELL = Math.max(...SLIDE_SIZES) ** 2 - 1;

/** Dominó: segundos para jugar. Al agotarse, la máquina juega por esa persona. */
export const DOMINO_TURNS = [15, 30, 60] as const;
export const DOMINO_SEATS = 4;
/** Nombres de las sillas que ocupa la máquina. */
export const DOMINO_BOTS = ['Papo', 'Chichí', 'Mon', 'Cuqui'] as const;

export const DEFAULT_THEME: ThemeId = 'todas';
