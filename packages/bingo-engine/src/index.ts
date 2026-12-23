import { createRng } from '@sopa/engine/rng';

/** Se guarda con cada resultado: al cambiar cartones o figuras, aumenta. */
export const BINGO_VERSION = 1;
export const BALLS = 75;
export const COLUMNS = ['B', 'I', 'N', 'G', 'O'] as const;
const PER_COLUMN = BALLS / COLUMNS.length;
/** La casilla del centro es libre: vale 0 y siempre cuenta como marcada. */
export const FREE_CELL = 12;

export const BINGO_PATTERNS = ['linea', 'esquinas', 'equis', 'lleno'] as const;
export type BingoPattern = (typeof BINGO_PATTERNS)[number];

/** 25 números, fila a fila. */
export interface BingoCard {
  readonly card: readonly number[];
}

/** Columna de una bola, de 0 a 4. */
export const columnOf = (ball: number): number => Math.floor((ball - 1) / PER_COLUMN);
/** Nombre completo de una bola: «B 7». */
export const ballName = (ball: number): string => `${COLUMNS[columnOf(ball)] ?? ''} ${ball}`;

export function createCard(seed: string): BingoCard {
  const rng = createRng(`carton|${seed}`);
  const columns = COLUMNS.map((_, c) => rng.shuffle(Array.from({ length: PER_COLUMN }, (_, i) => c * PER_COLUMN + i + 1)));
  return { card: Array.from({ length: 25 }, (_, cell) => (cell === FREE_CELL ? 0 : (columns[cell % 5]?.[Math.floor(cell / 5)] ?? 0))) };
}

/** Las 75 bolas, en el orden en que saldrán. */
export const drawOrder = (seed: string): number[] => createRng(`bolas|${seed}`).shuffle(Array.from({ length: BALLS }, (_, i) => i + 1));

const range = [0, 1, 2, 3, 4];
const DIAGONALS = [range.map((i) => i * 6), range.map((i) => i * 4 + 4)];
/** Conjuntos de casillas que cantan bingo: basta con completar uno. */
export const PATTERN_LINES: Readonly<Record<BingoPattern, readonly (readonly number[])[]>> = {
  linea: [...range.map((r) => range.map((c) => r * 5 + c)), ...range.map((c) => range.map((r) => r * 5 + c)), ...DIAGONALS],
  esquinas: [[0, 4, 20, 24]],
  equis: [[...new Set(DIAGONALS.flat())]],
  lleno: [Array.from({ length: 25 }, (_, i) => i)],
};

/** Casillas que pide la figura. */
export const patternSize = (pattern: BingoPattern): number => PATTERN_LINES[pattern][0]?.length ?? 0;

/** La línea más avanzada de la figura y cuántas casillas lleva marcadas. */
export function bestLine(pattern: BingoPattern, marked: readonly number[]): { cells: readonly number[]; found: number } {
  const on = new Set([...marked, FREE_CELL]);
  return PATTERN_LINES[pattern]
    .map((cells) => ({ cells, found: cells.filter((c) => on.has(c)).length }))
    .reduce((best, line) => (line.found > best.found ? line : best));
}

export const hasBingo = (pattern: BingoPattern, marked: readonly number[]): boolean => bestLine(pattern, marked).found === patternSize(pattern);

/** Casillas del cartón cuyo número está entre las bolas dadas. */
export function cellsIn({ card }: BingoCard, balls: readonly number[]): number[] {
  const called = new Set(balls);
  return card.flatMap((n, cell) => (called.has(n) ? [cell] : []));
}
