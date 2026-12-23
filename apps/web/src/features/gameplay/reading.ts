import { readLine, reverseLetters } from '@sopa/engine';
import type { Cell, Word } from '@sopa/engine';

/** Índice de la palabra de la lista que se lee entre dos celdas, en cualquier sentido; −1 si ninguna. */
export function matchWord(rows: readonly string[], words: readonly Word[], start: Cell, end: Cell): number {
  const letters = readLine(rows, start, end);
  if (!letters) return -1;
  const reversed = reverseLetters(letters);
  return words.findIndex((w) => w.letters === letters || w.letters === reversed);
}
