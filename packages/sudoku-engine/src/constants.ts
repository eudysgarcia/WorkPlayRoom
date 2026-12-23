import type { SudokuTier, Technique } from './types';

export const SUDOKU_CELLS = 81;
export const ALL_DIGITS = 0x1ff;
export const MAX_MISTAKES = 3;

export const rowOf = (cell: number): number => Math.floor(cell / 9);
export const colOf = (cell: number): number => cell % 9;
export const boxOf = (cell: number): number => Math.floor(rowOf(cell) / 3) * 3 + Math.floor(colOf(cell) / 3);

const cells = Array.from({ length: SUDOKU_CELLS }, (_, i) => i);
const nine = Array.from({ length: 9 }, (_, i) => i);

/** Filas (0–8), columnas (9–17) y bloques (18–26). */
export const UNITS: readonly (readonly number[])[] = [rowOf, colOf, boxOf].flatMap((unitOf) =>
  nine.map((n) => cells.filter((c) => unitOf(c) === n)),
);

/** Casillas que comparten fila, columna o bloque con cada una. */
export const PEERS: readonly (readonly number[])[] = cells.map((c) =>
  cells.filter((o) => o !== c && (rowOf(o) === rowOf(c) || colOf(o) === colOf(c) || boxOf(o) === boxOf(c))),
);

export const TIERS: Readonly<Record<Technique, SudokuTier>> = {
  'naked-single': 1, 'hidden-single': 1,
  pointing: 2, 'box-line': 2, 'naked-pair': 2, 'hidden-pair': 2,
  'naked-triple': 3, 'hidden-triple': 3, 'x-wing': 3,
  'xy-wing': 4, swordfish: 4,
};
