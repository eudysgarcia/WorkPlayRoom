import { generateCrossword } from '@sopa/crossword-engine';
import type { CrosswordPuzzle } from '@sopa/crossword-engine';
import { DEFAULT_CATEGORIES, DEFAULT_EXCLUDED, drawLetters } from '@sopa/stop-game-engine';

/** Juegos con reto diario clasificado en el servidor. */
export const DAILY_GAMES = ['cruzao', 'termine'] as const;
export type DailyGame = (typeof DAILY_GAMES)[number];

/** El día cambia a la vez en todo el mundo: medianoche UTC. */
export const dailyDay = (now: number): string => new Date(now).toISOString().slice(0, 10);

export const dailyCrossword = (day: string): CrosswordPuzzle => generateCrossword('media', 'todos', `diario|${day}`);

export const DAILY_STOP_SECONDS = 90;
export interface DailyStop {
  letter: string;
  categories: string[];
  durationSec: number;
}
export function dailyStop(day: string): DailyStop {
  const categories = [...DEFAULT_CATEGORIES];
  return { categories, letter: drawLetters(categories, DEFAULT_EXCLUDED, 1, `diario|${day}`)[0] ?? 'A', durationSec: DAILY_STOP_SECONDS };
}
