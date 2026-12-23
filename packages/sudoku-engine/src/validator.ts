import { PEERS, UNITS } from './constants';

export function isSolvedGrid(grid: string): boolean {
  return /^[1-9]{81}$/.test(grid) && UNITS.every((unit) => new Set(unit.map((c) => grid[c])).size === 9);
}

export const isGiven = (puzzle: string, cell: number): boolean => puzzle[cell] !== '0';

/** Casillas cuya cifra se repite en su fila, columna o bloque. */
export function conflictsOf(grid: string): number[] {
  return [...grid].flatMap((d, c) => (d !== '0' && (PEERS[c] ?? []).some((p) => grid[p] === d) ? [c] : []));
}

/** Combina pistas y cifras del jugador. Las pistas mandan. */
export function mergeGrid(puzzle: string, entries: Iterable<readonly [cell: number, digit: number]>): string {
  const grid = [...puzzle];
  for (const [cell, digit] of entries) if (grid[cell] === '0') grid[cell] = String(digit);
  return grid.join('');
}

export const emptyCells = (puzzle: string): number => puzzle.split('0').length - 1;
