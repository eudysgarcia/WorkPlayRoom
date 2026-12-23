import { LEVEL_RULES } from './difficulty';
import type { SudokuLevel } from './types';

/** Se guarda con cada resultado: si cambian las reglas, los puntos antiguos se siguen entendiendo. */
export const SCORING_VERSION = 1;

export type HintKind = 'candidates' | 'logic' | 'reveal';
export const MAX_HINTS = 3;

const BASE: Readonly<Record<SudokuLevel, number>> = { facil: 500, media: 900, dificil: 1500, experto: 2400, extremo: 3500 };
/** Parte de la base que cuesta cada ayuda. */
export const HINT_COST: Readonly<Record<HintKind, number>> = { candidates: 0.05, logic: 0.1, reveal: 0.2 };
const MISTAKE_COST = 0.15;

export interface ScoreInput {
  readonly level: SudokuLevel;
  readonly completed: boolean;
  /** Parte del tablero resuelta, de 0 a 1. */
  readonly progress: number;
  readonly elapsedMs: number;
  readonly mistakes: number;
  readonly hints: readonly HintKind[];
  readonly bestStreak: number;
}

export interface ScoreLine {
  readonly label: string;
  readonly points: number;
}

/** Desglose de la puntuación. Sin completar solo cuenta el avance: probar suerte no compensa. */
export function scoreSudoku(input: ScoreInput): { total: number; lines: ScoreLine[] } {
  const base = BASE[input.level];
  const { targetMs } = LEVEL_RULES[input.level];
  const part = (label: string, fraction: number): ScoreLine => ({ label, points: Math.round(base * fraction) });
  if (!input.completed) {
    const line = part('Avance', 0.3 * input.progress);
    return { total: line.points, lines: [line] };
  }
  const lines = [
    part('Tablero completo', 1),
    part('Tiempo', 0.5 * Math.max(0, 1 - input.elapsedMs / (2 * targetMs))),
    { label: `Mejor racha de ${input.bestStreak}`, points: input.bestStreak * 5 },
    ...(input.mistakes === 0 ? [part('Sin errores', 0.2)] : [part('Errores', -MISTAKE_COST * input.mistakes)]),
    ...(input.hints.length === 0 ? [part('Sin pistas', 0.1)] : [part('Pistas', -input.hints.reduce((sum, h) => sum + HINT_COST[h], 0))]),
  ].filter((l) => l.points !== 0);
  return { total: Math.max(0, lines.reduce((sum, l) => sum + l.points, 0)), lines };
}
