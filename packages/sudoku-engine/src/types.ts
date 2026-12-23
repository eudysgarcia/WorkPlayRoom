export const SUDOKU_LEVELS = ['facil', 'media', 'dificil', 'experto', 'extremo'] as const;
export type SudokuLevel = (typeof SUDOKU_LEVELS)[number];

/** Esfuerzo que exige la técnica más avanzada necesaria. */
export type SudokuTier = 1 | 2 | 3 | 4;

export type Technique =
  | 'naked-single' | 'hidden-single'
  | 'pointing' | 'box-line' | 'naked-pair' | 'hidden-pair'
  | 'naked-triple' | 'hidden-triple' | 'x-wing'
  | 'xy-wing' | 'swordfish';

/** Un paso de razonamiento: o coloca una cifra, o descarta candidatos. */
export interface Step {
  readonly technique: Technique;
  /** Casillas en las que hay que fijarse. */
  readonly cells: readonly number[];
  readonly digits: readonly number[];
  readonly place: { readonly cell: number; readonly digit: number } | null;
  readonly removals: readonly { readonly cell: number; readonly mask: number }[];
}

export interface SudokuBoard {
  /** 81 cifras, fila a fila; `0` es una casilla por resolver. */
  readonly puzzle: string;
  readonly solution: string;
  readonly level: SudokuLevel;
  readonly seed: string;
  readonly rating: SudokuRating;
}

export interface SudokuRating {
  readonly tier: SudokuTier;
  readonly techniques: readonly Technique[];
  readonly clues: number;
  readonly empty: number;
  /** Suma del coste de cada paso: compara tableros del mismo nivel. */
  readonly complexity: number;
  /** Estimación, sin calibrar con partidas reales. */
  readonly estimatedMs: number;
}

export class SudokuError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SudokuError';
  }
}
