import { isDouble } from '@sopa/domino-engine';
import type { Chain, Placed } from '@sopa/domino-engine';

/** Posición de una ficha en medias fichas: esquina superior izquierda y sentido de lectura. */
export interface Spot {
  readonly placed: Placed;
  readonly x: number;
  readonly y: number;
  readonly vertical: boolean;
  /** Los dos números en orden de lectura: de izquierda a derecha o de arriba abajo. */
  readonly faces: readonly [number, number];
}

interface ArmTile { placed: Placed; inner: number; outer: number }

/** Separación mínima entre los centros de dos filas: caben los dobles atravesados sin tocarse. */
const ROW_GAP = 2.5;
/** Lo que hay que dejar al final de una fila para la columna que baja, con un doble atravesado en ella. */
const TURN = 1.5;

/**
 * Un brazo que sale del centro. Se calcula siempre hacia la derecha y hacia abajo; los demás son el mismo, girado.
 * Va y viene entre `back` y `limit`. `inner` es el número que toca a la ficha anterior.
 *
 * Se dobla como en una mesa de verdad: los dobles van siempre atravesados, y junto a un doble se dobla
 * saliendo por su punta, nunca por el costado. Así no quedan escalones.
 */
function arm(tiles: readonly ArmTile[], start: number, limit: number, back: number): Spot[] {
  const spots: Spot[] = [];
  /** Dónde sigue la fila, el centro de la fila y hacia dónde va. */
  let [x, y, heading] = [start, 0, 1];
  /** Columna que baja: su centro y dónde acaba. */
  let column: { x: number; end: number } | null = null;
  let afterDouble = false;
  const hasRoom = (from: number, length: number): boolean => (heading > 0 ? from + length + TURN <= limit : from - length - TURN >= back);

  for (const { placed, inner, outer } of tiles) {
    const double = isDouble(placed.tile);
    if (column) {
      // Se vuelve a la fila por el costado de la última ficha o, si es un doble atravesado, por su punta.
      const row: number = column.end - 0.5;
      const from: number = column.x - heading * (afterDouble ? 1 : 0.5);
      heading = -heading;
      if (!double && row - y >= ROW_GAP && hasRoom(from, 2)) {
        [x, y, column] = [from, row, null];
      } else {
        heading = -heading;
        spots.push(double
          ? { placed, x: column.x - 1, y: column.end, vertical: false, faces: [inner, outer] }
          : { placed, x: column.x - 0.5, y: column.end, vertical: true, faces: [inner, outer] });
        column = { x: column.x, end: column.end + (double ? 1 : 2) };
        afterDouble = double;
        continue;
      }
    } else if (!double && !hasRoom(x, 2)) {
      const [center, top]: [number, number] = afterDouble ? [x - heading * 0.5, y + 1] : [x + heading * 0.5, y - 0.5];
      spots.push({ placed, x: center - 0.5, y: top, vertical: true, faces: [inner, outer] });
      column = { x: center, end: top + 2 };
      afterDouble = false;
      continue;
    }
    const length = double ? 1 : 2;
    const left = heading > 0 ? x : x - length;
    spots.push(double
      ? { placed, x: left, y: y - 1, vertical: true, faces: [inner, outer] }
      : { placed, x: left, y: y - 0.5, vertical: false, faces: heading > 0 ? [inner, outer] : [outer, inner] });
    x += heading * length;
    afterDouble = double;
  }
  return spots;
}

type Turn = (x: number, y: number) => readonly [number, number];
const HALF: Turn = (x, y) => [-x, -y];
const DOWN: Turn = (x, y) => [-y, x];
const UP: Turn = (x, y) => [y, -x];

function rotate(spot: Spot, turn: Turn): Spot {
  const [w, h] = spot.vertical ? [1, 2] : [2, 1];
  const [a, b] = [turn(spot.x, spot.y), turn(spot.x + w, spot.y + h)];
  const [x, y] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
  const vertical = Math.abs(a[0] - b[0]) === 1;
  // ¿La primera mitad sigue quedando antes al leer?
  const [p, q] = [turn(0, 0), spot.vertical ? turn(0, 1) : turn(1, 0)];
  const keeps = vertical ? q[1] > p[1] : q[0] > p[0];
  return { ...spot, x, y, vertical, faces: keeps ? spot.faces : [spot.faces[1], spot.faces[0]] };
}

const outward = (p: Placed): ArmTile => ({ placed: p, inner: p.left, outer: p.right });
const inward = (p: Placed): ArmTile => ({ placed: p, inner: p.right, outer: p.left });

/**
 * Fichas en zigzag desde el centro, dentro de `width` medias fichas. Al crecer, las puestas no se mueven.
 * En el americano, con el primer doble en la mesa, el centro pasa a ser ese doble y cada brazo se queda en su cuadrante.
 */
export function layoutChain(chain: Chain, width: number, height: number): Spot[] {
  const { line, up, down } = chain;
  const cross = chain.spinner === null ? -1 : line.findIndex((p) => p.tile === chain.spinner);
  const origin = cross >= 0 ? cross : chain.origin;
  const center = line[origin];
  if (!center) return [];
  const double = isDouble(center.tile);
  const half = double ? 0.5 : 1;
  const limit = width / 2;
  const back = cross >= 0 ? 1.5 : -limit;
  const [right, left] = [line.slice(origin + 1).map(outward), line.slice(0, origin).reverse().map(inward)];
  return [
    ...arm(left, half, limit, back).map((s) => rotate(s, HALF)).reverse(),
    { placed: center, x: -half, y: double ? -1 : -0.5, vertical: double, faces: [center.left, center.right] },
    ...arm(right, half, limit, back),
    ...arm(up.map(outward), 1, height / 2, 1.5).map((s) => rotate(s, UP)),
    ...arm(down.map(outward), 1, height / 2, 1.5).map((s) => rotate(s, DOWN)),
  ];
}
