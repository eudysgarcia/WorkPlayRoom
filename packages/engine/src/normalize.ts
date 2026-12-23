import type { Word } from './types';

const ENYE_PLACEHOLDER = '\u0001';

/**
 * Convierte una palabra en las letras del tablero.
 *  - Tildes y diéresis desaparecen: ÁRBOL → ARBOL, PINGÜINO → PINGUINO.
 *  - La Ñ es una letra propia y se conserva: ESPAÑA → ESPAÑA.
 *  - Espacios, guiones y cualquier otro signo se eliminan.
 * La operación es idempotente. La forma original se conserva en `Word.display`.
 */
export function normalizeWord(text: string): string {
  return text
    .normalize('NFC')
    .toLocaleUpperCase('es')
    .replaceAll('Ñ', ENYE_PLACEHOLDER)
    .normalize('NFD')
    .replaceAll(ENYE_PLACEHOLDER, 'Ñ')
    .replace(/[^A-ZÑ]/g, '');
}

export function toWord(text: string): Word {
  return { display: text.normalize('NFC').toLocaleUpperCase('es'), letters: normalizeWord(text) };
}

export function reverseLetters(letters: string): string {
  return [...letters].reverse().join('');
}
