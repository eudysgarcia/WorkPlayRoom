import { DIRECTION_VECTORS, directionBetween, isInside, lineCells, lineLength } from './directions';
import { reverseLetters } from './normalize';
import { DIRECTIONS } from './types';
import type { Board, Cell, Direction, Placement } from './types';

export function readLine(rows: readonly string[], start: Cell, end: Cell): string | null {
  const direction = directionBetween(start, end);
  if (!direction || !isInside(start, rows.length) || !isInside(end, rows.length)) return null;
  return lineCells(start, direction, lineLength(start, end))
    .map((cell) => rows[cell.row]?.[cell.col] ?? '')
    .join('');
}

export interface Occurrence {
  readonly start: Cell;
  readonly end: Cell;
  readonly direction: Direction;
}

/** Todas las apariciones de unas letras. Un palíndromo cuenta una sola vez por posición física. */
export function findOccurrences(rows: readonly string[], letters: string): Occurrence[] {
  const size = rows.length;
  const found: Occurrence[] = [];
  const seen = new Set<string>();
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (rows[row]?.[col] !== letters[0]) continue;
      for (const direction of DIRECTIONS) {
        const [dr, dc] = DIRECTION_VECTORS[direction];
        const last = letters.length - 1;
        const end = { row: row + dr * last, col: col + dc * last };
        if (!isInside(end, size)) continue;
        let matches = true;
        for (let i = 1; i <= last && matches; i++) {
          matches = rows[row + dr * i]?.[col + dc * i] === letters[i];
        }
        if (!matches) continue;
        const key = [row * size + col, end.row * size + end.col].sort((a, b) => a - b).join('-');
        if (seen.has(key)) continue;
        seen.add(key);
        found.push({ start: { row, col }, end, direction });
      }
    }
  }
  return found;
}

export type SelectionResult =
  | { readonly ok: true; readonly placement: Placement }
  | {
      readonly ok: false;
      readonly reason: 'OUT_OF_BOUNDS' | 'NOT_ALIGNED' | 'NOT_A_WORD' | 'ALREADY_FOUND';
    };

/**
 * Comprueba una selección contra la solución. Se acepta el trazo en ambos sentidos
 * (de la primera letra a la última o al revés) porque la palabra señalada es la misma.
 */
export function checkSelection(
  board: Pick<Board, 'size' | 'placements'>,
  start: Cell,
  end: Cell,
  found: ReadonlySet<string>,
): SelectionResult {
  if (!isInside(start, board.size) || !isInside(end, board.size)) {
    return { ok: false, reason: 'OUT_OF_BOUNDS' };
  }
  if (!directionBetween(start, end)) return { ok: false, reason: 'NOT_ALIGNED' };
  const same = (a: Cell, b: Cell): boolean => a.row === b.row && a.col === b.col;
  const placement = board.placements.find(
    (p) =>
      (same(p.start, start) && same(p.end, end)) || (same(p.start, end) && same(p.end, start)),
  );
  if (!placement) return { ok: false, reason: 'NOT_A_WORD' };
  if (found.has(placement.word.letters)) return { ok: false, reason: 'ALREADY_FOUND' };
  return { ok: true, placement };
}

/** Lista de problemas de un tablero; vacía si es correcto y resoluble sin ambigüedad. */
export function boardProblems(
  board: Pick<Board, 'size' | 'rows' | 'placements'>,
  directions: readonly Direction[],
): string[] {
  const problems: string[] = [];
  if (board.rows.length !== board.size || board.rows.some((r) => !/^[A-ZÑ]+$/.test(r) || r.length !== board.size)) {
    problems.push('La cuadrícula no es cuadrada o contiene caracteres no válidos');
  }
  for (const { word, start, end, direction } of board.placements) {
    if (!directions.includes(direction)) problems.push(`${word.letters}: dirección no permitida`);
    if (directionBetween(start, end) !== direction) problems.push(`${word.letters}: extremos incoherentes`);
    if (readLine(board.rows, start, end) !== word.letters) problems.push(`${word.letters}: no se lee en el tablero`);
    const count = findOccurrences(board.rows, word.letters).length;
    if (count !== 1) problems.push(`${word.letters}: aparece ${count} veces`);
  }
  return problems;
}

/** Dos palabras son ambiguas si una se lee dentro de la otra en cualquier sentido. */
export function areAmbiguous(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return long.includes(short) || long.includes(reverseLetters(short));
}
