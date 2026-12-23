import { bitCount, digitOf, loadWork, placeDigit } from './candidates';
import type { Work } from './candidates';
import { SUDOKU_CELLS, TIERS } from './constants';
import { findStep } from './strategies';
import type { Step, SudokuTier, Technique } from './types';

export interface LogicResult {
  /** `null` si las técnicas permitidas no bastan. */
  readonly solution: string | null;
  readonly tier: SudokuTier;
  /** Técnicas usadas, sin repetir. */
  readonly techniques: readonly Technique[];
  readonly steps: number;
  readonly complexity: number;
}

const COST: Readonly<Record<SudokuTier, number>> = { 1: 1, 2: 4, 3: 9, 4: 16 };

function apply(work: Work, step: Step): void {
  if (step.place) placeDigit(work, step.place.cell, step.place.digit);
  for (const { cell, mask } of step.removals) work.candidates[cell] = (work.candidates[cell] ?? 0) & ~mask;
}

/** Resuelve sin probar suerte. Que lo consiga demuestra además que la solución es única. */
export function solveByLogic(puzzle: string, maxTier: SudokuTier = 4): LogicResult {
  const work = loadWork(puzzle);
  const used = new Set<Technique>();
  let tier: SudokuTier = 1;
  let steps = 0;
  let complexity = 0;
  while (work.left > 0) {
    const step = findStep(work, maxTier);
    if (!step) break;
    const cost = TIERS[step.technique];
    used.add(step.technique);
    if (cost > tier) tier = cost;
    steps++;
    complexity += COST[cost];
    apply(work, step);
  }
  return { solution: work.left === 0 ? work.grid.join('') : null, tier, techniques: [...used], steps, complexity };
}

/** Siguiente razonamiento posible a partir de un tablero a medias y sin errores. */
export function nextStep(grid: string): Step | null {
  return findStep(loadWork(grid), 4);
}

/** Cuenta soluciones por fuerza bruta, hasta `limit`: 0 es imposible y 2, ambiguo. No usa las técnicas de arriba. */
export function countSolutions(puzzle: string, limit = 2): number {
  const search = (work: Work): number => {
    if (work.left === 0) return 1;
    let best = -1;
    let options = 10;
    for (let c = 0; c < SUDOKU_CELLS; c++) {
      if (work.grid[c] !== 0) continue;
      const n = bitCount(work.candidates[c] ?? 0);
      if (n < options) [best, options] = [c, n];
    }
    let found = 0;
    for (let mask = work.candidates[best] ?? 0; mask !== 0 && found < limit; mask &= mask - 1) {
      const next: Work = { candidates: work.candidates.slice(), grid: work.grid.slice(), left: work.left };
      placeDigit(next, best, digitOf(mask & -mask));
      found += search(next);
    }
    return found;
  };
  return Math.min(limit, search(loadWork(puzzle)));
}
