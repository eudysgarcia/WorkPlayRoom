/** Puntos por longitud de la palabra en el tablero. */
export function wordPoints(length: number): number {
  if (length >= 9) return 40;
  if (length >= 7) return 30;
  if (length >= 5) return 20;
  return 10;
}
