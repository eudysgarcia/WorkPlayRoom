import { cleanAnswer, fitsLetter, normalizeStopAnswer } from './answers';
import { TOP_POINTS } from './types';

/** Se guarda con cada resultado: al cambiar los puntos, aumenta. */
export const STOP_SCORING_VERSION = 2;

export interface CountedAnswer {
  readonly text: string;
  readonly counts: boolean;
}

/**
 * Cuenta las respuestas que empiezan por la letra, sin juzgar si existen ni si encajan en la categoría.
 * La misma respuesta en dos categorías solo cuenta una vez.
 */
export function countAnswers(categories: readonly string[], letter: string, answers: readonly string[]): { answers: CountedAnswer[]; valid: number; score: number } {
  const seen = new Set<string>();
  const counted = categories.map((_, i): CountedAnswer => {
    const text = cleanAnswer(answers[i] ?? '');
    const key = normalizeStopAnswer(text);
    const counts = fitsLetter(letter, text) && !seen.has(key);
    seen.add(key);
    return { text, counts };
  });
  const valid = counted.filter((a) => a.counts).length;
  return { answers: counted, valid, score: valid * TOP_POINTS };
}
