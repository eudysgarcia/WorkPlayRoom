import type { SudokuLevel } from '@sopa/sudoku-engine';

/** Los niveles se llaman igual en todos los juegos que los tienen. */
export const LEVEL_LABELS: Readonly<Record<SudokuLevel, string>> = {
  facil: 'Fácil', media: 'Media', dificil: 'Difícil', experto: 'Experto', extremo: 'Extremo',
};

/** Termine no tiene niveles: su historial distingue el ritmo de las rondas. */
export const PACE_LABELS = { 'con-tiempo': 'Con tiempo', 'sin-tiempo': 'Sin tiempo' } as const;
