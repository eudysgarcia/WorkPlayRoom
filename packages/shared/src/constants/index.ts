import type { Direction, ThemeId, WordLevel } from '@sopa/engine';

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

export const DEFAULT_THEME: ThemeId = 'todas';
