import { generateCrosswordV1 } from '@sopa/crossword-engine';
import type { CrosswordPuzzle } from '@sopa/crossword-engine';
import { generateCrossword } from '@sopa/crossword-engine/bank';

/** Primer día con el banco grande: cambiarlo a mitad de un día invalidaría los intentos ya empezados. */
const BIG_BANK_SINCE = '2027-01-01';
/** Solo en el servidor: así el navegador no lleva el generador del reto. */
export const dailyCrossword = (day: string): CrosswordPuzzle => (day < BIG_BANK_SINCE ? generateCrosswordV1 : generateCrossword)('media', 'todos', `diario|${day}`);
