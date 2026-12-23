export const DIRECTIONS = ['E', 'S', 'SE', 'NE', 'W', 'N', 'NW', 'SW'] as const;
export type Direction = (typeof DIRECTIONS)[number];

export interface Cell {
  readonly row: number;
  readonly col: number;
}

/** Palabra lista para jugar: `display` conserva la ortografía, `letters` es lo que aparece en el tablero. */
export interface Word {
  readonly display: string;
  readonly letters: string;
}

export interface Placement {
  readonly word: Word;
  readonly start: Cell;
  readonly end: Cell;
  readonly direction: Direction;
}

export interface DifficultyMetrics {
  /** Valor agregado con el que se comparan tableros. */
  readonly total: number;
  /** Esfuerzo por orientación y longitud de cada palabra. */
  readonly orientation: number;
  /** Letras compartidas entre palabras. */
  readonly crossings: number;
  /** 0 = palabras amontonadas, 1 = repartidas por todo el tablero. */
  readonly spread: number;
  /** Distancia media entre los centros de las palabras, relativa al tamaño. */
  readonly wordDistance: number;
  /** Comienzos falsos por palabra: sitios que parecen el inicio de una palabra y no lo son. */
  readonly decoys: number;
  readonly byDirection: Readonly<Partial<Record<Direction, number>>>;
}

export interface Board {
  readonly size: number;
  /** Una cadena por fila. */
  readonly rows: readonly string[];
  readonly placements: readonly Placement[];
  readonly seed: string;
  readonly generatorVersion: number;
  readonly difficulty: DifficultyMetrics;
}

export interface BoardConfig {
  readonly size: number;
  readonly words: readonly Word[];
  readonly directions: readonly Direction[];
}

export type EngineErrorCode =
  | 'INVALID_CONFIG'
  | 'NOT_ENOUGH_WORDS'
  | 'GENERATION_FAILED'
  | 'UNFAIR_BOARDS';

export class EngineError extends Error {
  constructor(
    readonly code: EngineErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'EngineError';
  }
}
