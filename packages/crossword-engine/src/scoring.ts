import { LEVEL_RULES } from './generator';
import type { CrosswordLevel } from './types';

/** Se guarda con cada resultado: al cambiar los pesos, aumenta. */
export const CROSSWORD_SCORING_VERSION = 1;

export type CrosswordHelp = 'check' | 'letter' | 'word';
export const CROSSWORD_HELP_COST: Readonly<Record<CrosswordHelp, number>> = { check: 10, letter: 20, word: 50 };
const POINTS_PER_LETTER = 10;
const LEVEL_FACTOR: Readonly<Record<CrosswordLevel, number>> = { facil: 1, media: 1.5, dificil: 2 };

export interface CrosswordScoreInput {
  level: CrosswordLevel;
  completed: boolean;
  /** Letras de las palabras resueltas, sin contar las que resolvió una ayuda. */
  letters: number;
  elapsedMs: number;
  helps: readonly CrosswordHelp[];
}

export interface CrosswordScoreLine {
  label: string;
  points: number;
}

/** Puntos por palabra resuelta, según su longitud. */
export const wordScore = (length: number): number => length * POINTS_PER_LETTER;

export function scoreCrossword({ level, completed, letters, elapsedMs, helps }: CrosswordScoreInput): { total: number; lines: CrosswordScoreLine[] } {
  const base = Math.round(letters * POINTS_PER_LETTER * LEVEL_FACTOR[level]);
  const lines: CrosswordScoreLine[] = [{ label: 'Palabras resueltas', points: base }];
  if (completed) {
    lines.push({ label: 'Tablero completo', points: 200 * LEVEL_FACTOR[level] });
    const spare = Math.max(0, 1 - elapsedMs / (LEVEL_RULES[level].targetMs * 2));
    if (spare > 0) lines.push({ label: 'Rapidez', points: Math.round(base * 0.5 * spare) });
    if (helps.length === 0) lines.push({ label: 'Sin ayudas', points: Math.round(base * 0.2) });
  }
  const cost = helps.reduce((sum, h) => sum + CROSSWORD_HELP_COST[h], 0);
  if (cost > 0) lines.push({ label: helps.length === 1 ? '1 ayuda' : `${helps.length} ayudas`, points: -cost });
  return { total: Math.max(0, lines.reduce((sum, l) => sum + l.points, 0)), lines };
}
