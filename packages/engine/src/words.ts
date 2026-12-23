import { DICTIONARY } from './dictionary';
import type { CategoryId, DictionaryEntry, WordLevel } from './dictionary';
import { normalizeWord } from './normalize';
import { createRng } from './rng';
import { EngineError } from './types';
import type { Word } from './types';
import { areAmbiguous } from './validate';

export type ThemeId = CategoryId | 'todas';

/** Parte del tablero que pueden ocupar las palabras; por encima, la generación se vuelve frágil. */
const LETTER_BUDGET = 0.6;

export function maxWordsForSize(size: number): number {
  return Math.floor((size * size) / 9);
}

export interface PickWordsOptions {
  readonly theme: ThemeId;
  readonly count: number;
  readonly size: number;
  readonly seed: string;
  /** Niveles preferidos; si no alcanzan, se completa con el resto. */
  readonly levels?: readonly WordLevel[];
  /** Palabras ya normalizadas que conviene no repetir, por ejemplo las de la partida anterior. */
  readonly avoid?: readonly string[];
}

export function availableWords(theme: ThemeId, size: number): DictionaryEntry[] {
  return DICTIONARY.filter(
    (e) => e.available && e.length <= size && (theme === 'todas' || e.category === theme),
  );
}

export function pickWords(options: PickWordsOptions): Word[] {
  const { theme, count, size, seed, levels, avoid = [] } = options;
  if (count > maxWordsForSize(size)) {
    throw new EngineError('INVALID_CONFIG', `Un tablero de ${size}×${size} admite hasta ${maxWordsForSize(size)} palabras`);
  }
  const rng = createRng(`words|${seed}`);
  const avoided = new Set(avoid.map(normalizeWord));
  const rank = (e: DictionaryEntry): number =>
    (avoided.has(e.letters) ? 2 : 0) + (levels && !levels.includes(e.level) ? 1 : 0);
  const pool = rng.shuffle(availableWords(theme, size)).sort((a, b) => rank(a) - rank(b));

  const chosen: DictionaryEntry[] = [];
  const fits = (entry: DictionaryEntry, others: readonly DictionaryEntry[]): boolean =>
    others.every((o) => !areAmbiguous(o.letters, entry.letters));
  for (const entry of pool) {
    if (chosen.length === count) break;
    if (fits(entry, chosen)) chosen.push(entry);
  }

  // Si las palabras ocupan demasiado, se cambia la más larga por otra más corta.
  const budget = Math.floor(size * size * LETTER_BUDGET);
  const used = (): number => chosen.reduce((sum, e) => sum + e.length, 0);
  while (chosen.length === count && used() > budget) {
    const longest = chosen.reduce((a, b) => (b.length > a.length ? b : a));
    const rest = chosen.filter((e) => e !== longest);
    const shorter = pool.find((e) => e.length < longest.length && !rest.includes(e) && fits(e, rest));
    if (!shorter) break;
    chosen.splice(chosen.indexOf(longest), 1, shorter);
  }

  if (chosen.length < count) {
    throw new EngineError('NOT_ENOUGH_WORDS', 'Este tema no tiene suficientes palabras para esa configuración.');
  }
  return chosen
    .map(({ display, letters }) => ({ display, letters }))
    .sort((a, b) => a.display.localeCompare(b.display, 'es'));
}
