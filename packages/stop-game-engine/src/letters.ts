import { createRng } from '@sopa/engine/rng';
import { listOf } from './answers';
import { isKnownCategory } from './categories';

/** La Ñ es una letra más, aunque de entrada está excluida: casi ninguna categoría tiene respuestas. */
export const LETTERS = [...'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'] as const;
export const DEFAULT_EXCLUDED = 'KÑQWXYZ';
/** Respuestas conocidas que debe haber en cada categoría para que una letra sea justa. */
const MIN_ANSWERS = 2;

/** Letras que se pueden jugar: ni excluidas, ni imposibles en alguna de las categorías con lista. */
export function playableLetters(categories: readonly string[], excluded: string): string[] {
  const known = categories.filter(isKnownCategory);
  return LETTERS.filter((letter) => !excluded.includes(letter) && known.every((c) => {
    let found = 0;
    for (const key of listOf(c).keys()) if (key.startsWith(letter) && ++found >= MIN_ANSWERS) return true;
    return false;
  }));
}

/** Una letra por ronda, sin repetir mientras queden. La misma semilla da siempre las mismas. */
export function drawLetters(categories: readonly string[], excluded: string, rounds: number, seed: string): string[] {
  const letters = playableLetters(categories, excluded);
  if (letters.length === 0) return [];
  const order = createRng(`termine|${seed}`).shuffle(letters);
  return Array.from({ length: rounds }, (_, i) => order[i % order.length] ?? '');
}
