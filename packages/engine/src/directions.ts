import type { Cell, Direction } from './types';

export const DIRECTION_VECTORS: Readonly<Record<Direction, readonly [row: number, col: number]>> = {
  E: [0, 1],
  W: [0, -1],
  S: [1, 0],
  N: [-1, 0],
  SE: [1, 1],
  SW: [1, -1],
  NE: [-1, 1],
  NW: [-1, -1],
};

/** Dirección de la recta entre dos celdas, o `null` si no están alineadas o son la misma. */
export function directionBetween(start: Cell, end: Cell): Direction | null {
  const dr = end.row - start.row;
  const dc = end.col - start.col;
  if (dr === 0 && dc === 0) return null;
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const sr = Math.sign(dr);
  const sc = Math.sign(dc);
  for (const [name, [r, c]] of Object.entries(DIRECTION_VECTORS)) {
    if (r === sr && c === sc) return name as Direction;
  }
  return null;
}

export function lineCells(start: Cell, direction: Direction, length: number): Cell[] {
  const [dr, dc] = DIRECTION_VECTORS[direction];
  return Array.from({ length }, (_, i) => ({ row: start.row + dr * i, col: start.col + dc * i }));
}

export function lineLength(start: Cell, end: Cell): number {
  return Math.max(Math.abs(end.row - start.row), Math.abs(end.col - start.col)) + 1;
}

export function isInside(cell: Cell, size: number): boolean {
  return (
    Number.isInteger(cell.row) &&
    Number.isInteger(cell.col) &&
    cell.row >= 0 &&
    cell.col >= 0 &&
    cell.row < size &&
    cell.col < size
  );
}

/** Ajusta el extremo de un arrastre a la recta válida más cercana, para no exigir puntería exacta. */
export function snapToLine(start: Cell, target: Cell, size: number): Cell {
  const dr = target.row - start.row;
  const dc = target.col - start.col;
  if (dr === 0 && dc === 0) return start;
  const octant = Math.round(Math.atan2(dr, dc) / (Math.PI / 4));
  const angle = octant * (Math.PI / 4);
  const stepRow = Math.round(Math.sin(angle));
  const stepCol = Math.round(Math.cos(angle));
  let steps = Math.max(Math.abs(dr), Math.abs(dc));
  let end = { row: start.row + stepRow * steps, col: start.col + stepCol * steps };
  while (steps > 0 && !isInside(end, size)) {
    steps--;
    end = { row: start.row + stepRow * steps, col: start.col + stepCol * steps };
  }
  return end;
}
