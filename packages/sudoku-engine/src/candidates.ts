import { ALL_DIGITS, PEERS, SUDOKU_CELLS } from './constants';

/** Tablero en resolución: candidatos por casilla (un bit por cifra; 0 en las resueltas). */
export interface Work {
  readonly candidates: Uint16Array;
  readonly grid: Uint8Array;
  left: number;
}

export const bitOf = (digit: number): number => 1 << (digit - 1);
export const digitOf = (singleBit: number): number => 32 - Math.clz32(singleBit);

export function bitCount(mask: number): number {
  let n = 0;
  for (let m = mask; m !== 0; m &= m - 1) n++;
  return n;
}

export function digitsOf(mask: number): number[] {
  const out: number[] = [];
  for (let m = mask; m !== 0; m &= m - 1) out.push(digitOf(m & -m));
  return out;
}

export function placeDigit(work: Work, cell: number, digit: number): void {
  const bit = bitOf(digit);
  work.grid[cell] = digit;
  work.candidates[cell] = 0;
  work.left--;
  for (const p of PEERS[cell] ?? []) work.candidates[p] = (work.candidates[p] ?? 0) & ~bit;
}

export function loadWork(grid: string): Work {
  const work: Work = { candidates: new Uint16Array(SUDOKU_CELLS).fill(ALL_DIGITS), grid: new Uint8Array(SUDOKU_CELLS), left: SUDOKU_CELLS };
  for (let c = 0; c < SUDOKU_CELLS; c++) {
    const digit = Number(grid[c]);
    if (digit > 0) placeDigit(work, c, digit);
  }
  return work;
}

/** Cifras que no chocan con la fila, la columna ni el bloque de una casilla vacía. */
export function candidatesOf(grid: string, cell: number): number[] {
  if (grid[cell] !== '0') return [];
  const taken = new Set((PEERS[cell] ?? []).map((p) => grid[p]));
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !taken.has(String(d)));
}
