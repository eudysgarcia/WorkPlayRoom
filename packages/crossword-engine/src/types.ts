import type { CrosswordThemeId } from './bank';

export const CROSSWORD_LEVELS = ['facil', 'media', 'dificil'] as const;
export type CrosswordLevel = (typeof CROSSWORD_LEVELS)[number];
export type CrosswordTheme = CrosswordThemeId | 'todos';
export type CrosswordDirection = 'across' | 'down';

/** Lo que ve quien juega: sin respuestas. */
export interface CrosswordEntryView {
  /** Posición en `entries`; identifica la palabra en los mensajes. */
  readonly id: number;
  readonly number: number;
  readonly direction: CrosswordDirection;
  readonly row: number;
  readonly col: number;
  readonly length: number;
  readonly clue: string;
}

export interface CrosswordView {
  readonly rows: number;
  readonly cols: number;
  readonly entries: readonly CrosswordEntryView[];
}

export interface CrosswordEntry extends CrosswordEntryView {
  readonly answer: string;
  readonly display: string;
}

export interface CrosswordPuzzle {
  readonly rows: number;
  readonly cols: number;
  readonly entries: readonly CrosswordEntry[];
  readonly id: string;
  /** Versión del banco y de la colocación con que se creó. */
  readonly version: number;
  readonly language: 'es';
  readonly level: CrosswordLevel;
  readonly theme: CrosswordTheme;
}

export class CrosswordError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CrosswordError';
  }
}
