import { directionBetween, lineCells, lineLength } from './directions';
import type { Cell, DifficultyMetrics, Direction, Placement } from './types';

/**
 * Coste relativo de localizar una palabra según su orientación. Leer de izquierda a derecha
 * es lo más natural; las diagonales inversas son lo más lento. Son pesos heurísticos.
 */
const DIRECTION_COST: Readonly<Record<Direction, number>> = {
  E: 1,
  S: 1.25,
  SE: 1.6,
  NE: 1.75,
  W: 1.9,
  N: 2,
  SW: 2.25,
  NW: 2.4,
};

const cellKey = (c: Cell): string => `${c.row},${c.col}`;

export function measureDifficulty(
  rows: readonly string[],
  placements: readonly Placement[],
): DifficultyMetrics {
  const size = rows.length;
  const count = placements.length;
  const byDirection: Partial<Record<Direction, number>> = {};
  const usage = new Map<string, number>();
  const centers: { row: number; col: number }[] = [];
  let orientation = 0;

  for (const { word, start, end, direction } of placements) {
    byDirection[direction] = (byDirection[direction] ?? 0) + 1;
    // Las palabras cortas destacan menos entre el relleno.
    const lengthFactor = 1 + Math.max(0, 8 - word.letters.length) * 0.06;
    orientation += DIRECTION_COST[direction] * lengthFactor;
    centers.push({ row: (start.row + end.row) / 2, col: (start.col + end.col) / 2 });
    const line = lineCells(start, directionBetween(start, end) ?? direction, lineLength(start, end));
    for (const cell of line) usage.set(cellKey(cell), (usage.get(cellKey(cell)) ?? 0) + 1);
  }

  const crossings = [...usage.values()].reduce((sum, n) => sum + (n - 1), 0);

  // Reparto espacial: en cuántos de los 9 sectores del tablero hay letras de palabras.
  const sectors = new Set<number>();
  for (const key of usage.keys()) {
    const [row = 0, col = 0] = key.split(',').map(Number);
    sectors.add(Math.floor((row * 3) / size) * 3 + Math.floor((col * 3) / size));
  }
  const spread = sectors.size / 9;

  let distance = 0;
  let pairs = 0;
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const a = centers[i];
      const b = centers[j];
      if (!a || !b) continue;
      distance += Math.hypot(a.row - b.row, a.col - b.col);
      pairs++;
    }
  }
  const wordDistance = pairs === 0 ? 0 : distance / pairs / size;

  // Comienzos falsos: la primera letra seguida, en cualquier vecino, por la segunda.
  let starts = 0;
  for (const { word } of placements) {
    const [first, second] = word.letters;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if (rows[row]?.[col] !== first) continue;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if ((dr !== 0 || dc !== 0) && rows[row + dr]?.[col + dc] === second) starts++;
          }
        }
      }
    }
  }
  const decoys = count === 0 ? 0 : (starts - count) / count;

  const total =
    orientation +
    crossings * 0.15 +
    count * (spread * 0.3 + wordDistance * 0.5 + Math.min(decoys, 12) * 0.06);

  return { total, orientation, crossings, spread, wordDistance, decoys, byDirection };
}
