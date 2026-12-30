import { normalizeWord } from '@sopa/engine/normalize';
import type { Rng } from '@sopa/engine/rng';
import { CROSSWORD_THEMES, HAND_BANK } from './bank';
import type { BankEntry, CrosswordThemeId } from './bank';
import { arrange, LEVEL_RULES, noPuzzle } from './generator';
import { clueKey } from './grid';
import { OPEN_SOURCE } from './open-bank';
import type { CrosswordLevel, CrosswordPuzzle, CrosswordTheme } from './types';

/** Pesa casi dos megas: se importa aparte, por `@sopa/crossword-engine/bank`, y solo al armar un crucigrama. */

/** Candidatas por tablero: de sobra para colocar 18 palabras sin analizar el banco entero. */
const SAMPLE = 240;
/** Parte de palabras comunes en cada nivel. El resto son del nivel 2; en difícil, las comunes solo rellenan. */
const COMMON: Readonly<Record<CrosswordLevel, number>> = { facil: 1, media: 0.6, dificil: 0.25 };

const lines = new Map<string, readonly string[]>();
/** Líneas `palabra:pista` de un tema y nivel, sin analizar. */
function linesOf(theme: CrosswordThemeId, level: 1 | 2): readonly string[] {
  const key = `${theme}${level}`;
  let found = lines.get(key);
  if (!found) {
    const own = HAND_BANK.filter((e) => e.theme === theme && e.level === level).map((e) => `${e.display}:${e.clue}`);
    found = [...own, ...OPEN_SOURCE[theme][level === 1 ? 0 : 1].split('\n')];
    lines.set(key, found);
  }
  return found;
}

const clueOf = (line: string): string => line.slice(line.indexOf(':') + 1);
function parse(line: string, theme: CrosswordThemeId, level: 1 | 2): BankEntry {
  const display = line.slice(0, line.indexOf(':'));
  return { display, answer: normalizeWord(display), clue: clueOf(line), theme, level };
}

/** Todas las entradas. Es lento: para pruebas y herramientas. */
export const allEntries = (): BankEntry[] =>
  CROSSWORD_THEMES.flatMap(({ id }) => ([1, 2] as const).flatMap((level) => linesOf(id, level).map((line) => parse(line, id, level))));

/** `count` líneas al azar que quepan en el tablero y no hayan salido. */
function drawFresh(source: readonly string[], count: number, size: number, ages: ReadonlyMap<string, number>, rng: Rng): string[] {
  const fits = source.filter((line) => line.indexOf(':') <= size);
  const drawn: string[] = [];
  // Fisher-Yates parcial: basta llegar hasta donde haga falta.
  for (let i = 0; i < fits.length && drawn.length < count; i++) {
    const j = i + rng.int(fits.length - i);
    const line = fits[j] ?? '';
    fits[j] = fits[i] ?? '';
    if (ages.size === 0 || !ages.has(clueKey(clueOf(line)))) drawn.push(line);
  }
  return drawn;
}

/** Parte de las pistas ya vistas que puede volver, empezando por las más antiguas. Nunca antes que las nuevas. */
const COMEBACK = [0, 0.5, 1] as const;
/** Se insiste más antes de aceptar una repetida. */
const FRESH_ATTEMPTS = 60;

/**
 * Crucigrama determinista: la misma semilla y lo mismo ya visto dan siempre el mismo.
 * `seen` son las claves (`clueKey`) de las pistas ya jugadas, de la más antigua a la más reciente: no vuelven a salir
 * mientras las nuevas alcancen.
 */
export function generateCrossword(level: CrosswordLevel, theme: CrosswordTheme, seed: string, seen: readonly string[] = []): CrosswordPuzzle {
  const { size } = LEVEL_RULES[level];
  const ages = new Map(seen.map((key, i) => [key, i]));
  const themes = CROSSWORD_THEMES.map((t) => t.id).filter((id) => theme === 'todos' || id === theme);
  // Con todos los temas mezclados, la raíz evita que el vocabulario, mucho mayor, tape a los demás.
  const weight = (id: CrosswordThemeId): number => Math.sqrt(linesOf(id, 1).length + linesOf(id, 2).length);
  const whole = themes.reduce((sum, id) => sum + weight(id), 0);

  /** Las del nivel que toca y, si en un tema se acaban, las del otro antes que repetir. */
  const freshQueue = (rng: Rng): BankEntry[] => {
    const main: BankEntry[] = [];
    const filler: BankEntry[] = [];
    for (const id of themes) {
      const quota = Math.ceil((SAMPLE * weight(id)) / whole);
      const common = Math.ceil(quota * COMMON[level]);
      const take = (of: 1 | 2, count: number): BankEntry[] => drawFresh(linesOf(id, of), count, size, ages, rng).map((line) => parse(line, id, of));
      const [easy, hard] = [take(1, common), take(2, quota - common)];
      if (level === 'dificil') {
        main.push(...hard);
        filler.push(...easy);
      } else main.push(...easy, ...hard);
      if (theme !== 'todos' && easy.length < common) filler.push(...take(2, quota).filter((e) => !hard.some((h) => h.clue === e.clue)));
    }
    // Con todos los temas, el vocabulario cubre el hueco de los que se van agotando.
    const short = theme === 'todos' ? SAMPLE - main.length - filler.length : 0;
    if (short > 0) filler.push(...drawFresh(linesOf('lengua', level === 'facil' ? 1 : 2), short, size, ages, rng).map((line) => parse(line, 'lengua', level === 'facil' ? 1 : 2)));
    return [...rng.shuffle(main), ...rng.shuffle(filler)];
  };
  /** Solo hace falta cuando un tema está casi agotado. */
  const oldest = (share: number): BankEntry[] => {
    if (share === 0) return [];
    const levels = level === 'facil' ? ([1] as const) : ([1, 2] as const);
    const old = themes.flatMap((id) => levels.flatMap((of) => linesOf(id, of).filter((l) => l.indexOf(':') <= size && ages.has(clueKey(clueOf(l)))).map((l) => parse(l, id, of))));
    const age = (e: BankEntry): number => ages.get(clueKey(e.clue)) ?? 0;
    return old.sort((a, b) => age(a) - age(b)).slice(0, Math.ceil(old.length * share));
  };
  for (const share of COMEBACK) {
    const back = oldest(share);
    const puzzle = arrange(level, theme, seed, (rng) => [...freshQueue(rng), ...rng.shuffle(back)], share === 0 ? FRESH_ATTEMPTS : undefined);
    if (puzzle) return puzzle;
  }
  throw noPuzzle();
}
