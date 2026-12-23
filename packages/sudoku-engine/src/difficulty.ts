import { solveByLogic } from './solver';
import type { SudokuLevel, SudokuRating, SudokuTier } from './types';
import { emptyCells } from './validator';

export interface LevelRule {
  /** Pistas a las que se intenta llegar quitando casillas. */
  readonly clues: number;
  /** Con más pistas que estas, el tablero no vale para el nivel. */
  readonly maxClues: number;
  /** Técnica más avanzada que debe hacer falta: ni más ni menos. */
  readonly tier: SudokuTier;
  /** Tiempo objetivo. Estimado, sin calibrar con partidas reales. */
  readonly targetMs: number;
}

const MINUTE = 60_000;
export const LEVEL_RULES: Readonly<Record<SudokuLevel, LevelRule>> = {
  facil: { clues: 42, maxClues: 42, tier: 1, targetMs: 5 * MINUTE },
  media: { clues: 33, maxClues: 33, tier: 1, targetMs: 9 * MINUTE },
  dificil: { clues: 28, maxClues: 30, tier: 2, targetMs: 15 * MINUTE },
  experto: { clues: 24, maxClues: 28, tier: 3, targetMs: 22 * MINUTE },
  extremo: { clues: 23, maxClues: 28, tier: 4, targetMs: 32 * MINUTE },
};

export function rateSudoku(puzzle: string): SudokuRating | null {
  const { solution, tier, techniques, complexity } = solveByLogic(puzzle);
  if (!solution) return null;
  const empty = emptyCells(puzzle);
  return { tier, techniques, clues: 81 - empty, empty, complexity, estimatedMs: Math.round(empty * 5000 + complexity * 2500) };
}

/** ¿El tablero exige justo las técnicas de ese nivel y deja las casillas vacías que toca? */
export function fitsLevel(rating: SudokuRating, level: SudokuLevel): boolean {
  const { tier, maxClues } = LEVEL_RULES[level];
  return rating.tier === tier && rating.clues <= maxClues;
}
