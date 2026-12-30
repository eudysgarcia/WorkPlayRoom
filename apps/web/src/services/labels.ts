import type { BingoPattern } from '@sopa/bingo-engine';
import { DOMINO_GOALS, DOMINO_MODES } from '@sopa/domino-engine';
import type { DominoMode } from '@sopa/domino-engine';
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

/** Dominó: el historial distingue el modo y a cuánto se jugó. */
export const DOMINO_LABELS: Readonly<Record<DominoMode, string>> = { parejas: 'En parejas', pintintin: 'Pintintín', todos: 'Todos contra todos', mano: 'Mano a mano', americano: 'Americano' };
export const GOAL_LABELS: Readonly<Record<string, string>> = Object.fromEntries(DOMINO_GOALS.flatMap((n) => DOMINO_MODES.map((m) => [`${m === 'parejas' ? 'a' : m}-${n}`, `${DOMINO_LABELS[m]} a ${n}`])));
