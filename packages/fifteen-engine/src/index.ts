import { createRng } from '@sopa/engine/rng';

/** Se guarda con cada resultado: al cambiar la mezcla, aumenta. */
export const FIFTEEN_VERSION = 1;
export const SLIDE_SIZES = [3, 4, 5, 6, 7, 8, 9, 10] as const;
export type SlideSize = (typeof SLIDE_SIZES)[number];

/** Fichas fila a fila; `0` es el hueco. Resuelto: 1, 2, 3… y el hueco al final. */
export type Tiles = readonly number[];

/** Fichas que hay que ordenar. */
export const tileCount = (size: SlideSize): number => size * size - 1;
export const inPlace = (tiles: Tiles): number => tiles.filter((n, cell) => n === cell + 1).length;
export const isSolved = (tiles: Tiles): boolean => inPlace(tiles) === tiles.length - 1;

/** Pasos mínimos, sin contar estorbos, para llevar cada ficha a su sitio. */
function distance(tiles: Tiles, size: number): number {
  return tiles.reduce((sum, n, cell) => {
    if (n === 0) return sum;
    const home = n - 1;
    return sum + Math.abs((home % size) - (cell % size)) + Math.abs(Math.floor(home / size) - Math.floor(cell / size));
  }, 0);
}

/** La mitad de las mezclas no tiene solución: depende de la paridad de las inversiones y de la fila del hueco. */
export function isSolvable(tiles: Tiles, size: SlideSize): boolean {
  const order = tiles.filter((n) => n > 0);
  const inversions = order.reduce((sum, n, i) => sum + order.slice(i + 1).filter((m) => m < n).length, 0);
  const rowsBelow = size - 1 - Math.floor(tiles.indexOf(0) / size);
  return (inversions + (size % 2 === 0 ? rowsBelow : 0)) % 2 === 0;
}

/** Por debajo de esto, la mezcla casi viene hecha y se descarta. */
const MIN_DISTANCE: Readonly<Record<SlideSize, number>> = { 3: 10, 4: 26, 5: 56, 6: 97, 7: 154, 8: 230, 9: 328, 10: 450 };

export function createSlide(size: SlideSize, seed: string): number[] {
  const rng = createRng(`quince|${size}|${seed}`);
  for (;;) {
    const tiles = rng.shuffle(Array.from({ length: size * size }, (_, i) => i));
    if (!isSolvable(tiles, size)) {
      // Intercambiar dos fichas cambia la paridad.
      const [a, b] = [tiles.indexOf(1), tiles.indexOf(2)];
      [tiles[a], tiles[b]] = [2, 1];
    }
    if (distance(tiles, size) >= MIN_DISTANCE[size]) return tiles;
  }
}

/** Toca una casilla: si comparte fila o columna con el hueco, se desliza junto con las que haya en medio. */
export function slide(tiles: Tiles, size: SlideSize, cell: number): { tiles: number[]; moved: number } | null {
  const hole = tiles.indexOf(0);
  if (cell === hole || cell < 0 || cell >= tiles.length) return null;
  const sameRow = Math.floor(cell / size) === Math.floor(hole / size);
  if (!sameRow && cell % size !== hole % size) return null;
  const step = (sameRow ? 1 : size) * Math.sign(cell - hole);
  const next = [...tiles];
  let moved = 0;
  for (let at = hole; at !== cell; at += step, moved++) next[at] = tiles[at + step] ?? 0;
  next[cell] = 0;
  return { tiles: next, moved };
}

export type SlideDirection = 'left' | 'right' | 'up' | 'down';

/** Casilla de la ficha que entraría en el hueco moviéndose en esa dirección, o `null` si no la hay. */
export function cellToward(tiles: Tiles, size: SlideSize, direction: SlideDirection): number | null {
  const hole = tiles.indexOf(0);
  const [row, col] = [Math.floor(hole / size), hole % size];
  switch (direction) {
    case 'left': return col < size - 1 ? hole + 1 : null;
    case 'right': return col > 0 ? hole - 1 : null;
    case 'up': return row < size - 1 ? hole + size : null;
    case 'down': return row > 0 ? hole - size : null;
  }
}

/** Partida en curso: tablero, casillas tocadas y fichas desplazadas. */
export interface SlideRun {
  readonly tiles: Tiles;
  readonly taps: number;
  readonly moves: number;
}

export const newRun = (tiles: Tiles): SlideRun => ({ tiles, taps: 0, moves: 0 });

/** Aplica los toques en orden. `null` si alguno no es válido: entonces no vale ninguno. */
export function playTaps(run: SlideRun, size: SlideSize, cells: readonly number[]): SlideRun | null {
  let { tiles, taps, moves } = run;
  for (const cell of cells) {
    // Con el tablero resuelto ya no se juega.
    const next = isSolved(tiles) ? null : slide(tiles, size, cell);
    if (!next) return null;
    ({ tiles } = next);
    taps++;
    moves += next.moved;
  }
  return { tiles, taps, moves };
}
