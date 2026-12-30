import type { BingoPattern } from '@sopa/bingo-engine';
import { DOMINO_GOALS } from '@sopa/domino-engine';
import { SLIDE_SIZES } from '@sopa/fifteen-engine';
import type { SudokuLevel } from '@sopa/sudoku-engine';

/** Los niveles se llaman igual en todos los juegos que los tienen. */
export const LEVEL_LABELS: Readonly<Record<SudokuLevel, string>> = {
  facil: 'Fácil', media: 'Media', dificil: 'Difícil', experto: 'Experto', extremo: 'Extremo',
};

/** Termine no tiene niveles: su historial distingue el ritmo de las rondas. */
export const PACE_LABELS = { 'con-tiempo': 'Con tiempo', 'sin-tiempo': 'Sin tiempo' } as const;

export const PATTERN_LABELS: Readonly<Record<BingoPattern, string>> = { linea: 'Línea', esquinas: 'Cuatro esquinas', equis: 'Equis', lleno: 'Cartón lleno' };

/** Quince: así se guarda el tamaño en el historial. */
export const SIZE_LABELS: Readonly<Record<string, string>> = Object.fromEntries(SLIDE_SIZES.map((n) => [`${n}x${n}`, `${n}×${n}`]));

/** Dominó: el historial distingue a cuánto se jugó. */
export const GOAL_LABELS: Readonly<Record<string, string>> = Object.fromEntries(DOMINO_GOALS.map((n) => [`a-${n}`, `A ${n} puntos`]));
