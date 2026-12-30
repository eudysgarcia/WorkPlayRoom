import { isDouble } from '@sopa/domino-engine';
import type { Placed } from '@sopa/domino-engine';

/** Posición de una ficha en medias fichas: esquina superior izquierda y sentido de lectura. */
export interface Spot {
  readonly placed: Placed;
  readonly x: number;
  readonly y: number;
  readonly vertical: boolean;
  /** Los dos números en orden de lectura: de izquierda a derecha o de arriba abajo. */
  readonly faces: readonly [number, number];
}

/** Las filas quedan a tres medias fichas: caben los dobles atravesados sin tocarse. */
const DROP = 2;

/**
 * Un brazo desde la ficha de salida. Se calcula siempre hacia la derecha y hacia abajo; el otro brazo es el mismo, girado media vuelta.
 * `inner` es el número que toca a la ficha anterior.
 */
function arm(tiles: readonly { placed: Placed; inner: number; outer: number }[], start: number, limit: number): Spot[] {
  const spots: Spot[] = [];
  let [x, y, heading, falling] = [start, 0, 1, 0];
  for (const { placed, inner, outer } of tiles) {
    const double = isDouble(placed.tile);
    const length = double ? 1 : 2;
    // Hay que dejar sitio para la ficha que baja.
    if (falling === 0 && (heading > 0 ? x + length + 1 > limit : x - length - 1 < -limit)) falling = DROP;
    if (falling > 0) {
      const first = falling === DROP;
      // Al doblar, las dos fichas van en la misma columna, pegadas al final de la fila.
      spots.push({ placed, x: heading > 0 ? x : x - 1, y: y - 0.5 + (first ? 0 : 2), vertical: true, faces: [inner, outer] });
      falling--;
      if (falling === 0) {
        y += 3;
        heading = -heading;
      }
      continue;
    }
    const left = heading > 0 ? x : x - length;
    spots.push(double
      ? { placed, x: left, y: y - 1, vertical: true, faces: [inner, outer] }
      : { placed, x: left, y: y - 0.5, vertical: false, faces: heading > 0 ? [inner, outer] : [outer, inner] });
    x += heading * length;
  }
  return spots;
}

/** Fila de fichas en zigzag dentro de `width` medias fichas. La de salida queda siempre en el centro y las demás no se mueven al crecer. */
export function layoutLine(line: readonly Placed[], origin: number, width: number): Spot[] {
  const opening = line[origin];
  if (!opening) return [];
  const double = isDouble(opening.tile);
  const half = double ? 0.5 : 1;
  const right = arm(line.slice(origin + 1).map((p) => ({ placed: p, inner: p.left, outer: p.right })), half, width / 2);
  const left = arm(line.slice(0, origin).reverse().map((p) => ({ placed: p, inner: p.right, outer: p.left })), half, width / 2);
  return [
    ...left.reverse().map((s): Spot => {
      const [w, h] = s.vertical ? [1, 2] : [2, 1];
      return { ...s, x: -s.x - w, y: -s.y - h, faces: [s.faces[1], s.faces[0]] };
    }),
    { placed: opening, x: -half, y: double ? -1 : -0.5, vertical: double, faces: [opening.left, opening.right] },
    ...right,
  ];
}
