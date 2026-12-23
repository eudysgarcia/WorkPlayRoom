import { isKnownCategory } from './categories';
import type { StopCategoryId } from './categories';
import { LISTS } from './lists';

const ENYE = '\u0001';

/** Mayúsculas, sin tildes, espacios ni signos. La Ñ es una letra propia y las cifras se conservan. */
export function normalizeStopAnswer(text: string): string {
  return text.normalize('NFC').toLocaleUpperCase('es').replaceAll('Ñ', ENYE).normalize('NFD').replaceAll(ENYE, 'Ñ').replace(/[^A-ZÑ0-9]/g, '');
}

const cache = new Map<StopCategoryId, ReadonlyMap<string, string>>();
/** Clave normalizada → ortografía correcta. Solo sirve para elegir letras y dar ejemplos: nunca para juzgar respuestas. */
export function listOf(category: StopCategoryId): ReadonlyMap<string, string> {
  let list = cache.get(category);
  if (!list) {
    list = new Map(LISTS[category].split(',').map((w) => w.trim()).map((w) => [normalizeStopAnswer(w), w]));
    cache.set(category, list);
  }
  return list;
}

export const cleanAnswer = (raw: string): string => raw.replace(/\s+/g, ' ').trim();

/** Una letra suelta no es una respuesta. */
export function fitsLetter(letter: string, raw: string): boolean {
  const key = normalizeStopAnswer(raw);
  return key.length > 1 && key.startsWith(letter);
}

/** Ejemplo de la lista para enseñar qué se podía poner. */
export function exampleFor(category: string, letter: string, pick = 0): string | null {
  if (!isKnownCategory(category)) return null;
  const options = [...listOf(category)].filter(([key]) => key.startsWith(letter)).map(([, word]) => word);
  return options[pick % Math.max(1, options.length)] ?? null;
}
