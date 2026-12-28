import { isSolved, slide } from '@sopa/fifteen-engine';
import type { Tiles } from '@sopa/fifteen-engine';

/** Casillas que hay que tocar para resolver un 3×3 por el camino más corto (búsqueda en anchura). */
export function solve3x3(start: Tiles): number[] {
  const from = new Map<string, { parent: string; cell: number } | null>([[start.join(), null]]);
  let level: Tiles[] = [start];
  while (level.length > 0) {
    const next: Tiles[] = [];
    for (const tiles of level) {
      const key = tiles.join();
      if (isSolved(tiles)) {
        const path: number[] = [];
        for (let step = from.get(key); step; step = from.get(step.parent)) path.unshift(step.cell);
        return path;
      }
      for (let cell = 0; cell < 9; cell++) {
        const move = slide(tiles, 3, cell);
        if (!move || from.has(move.tiles.join())) continue;
        from.set(move.tiles.join(), { parent: key, cell });
        next.push(move.tiles);
      }
    }
    level = next;
  }
  throw new Error('Sin solución');
}
