import { generateBoard } from './generator';
import { createRng } from './rng';
import { EngineError } from './types';
import type { Board, BoardConfig, Direction } from './types';

export interface FairOptions {
  readonly seed: string;
  readonly count: number;
  /** Diferencia relativa máxima: (mayor − menor) / media. */
  readonly tolerance: number;
  readonly maxRounds?: number;
}

export interface FairBoards {
  readonly boards: readonly Board[];
  readonly spread: number;
  readonly tolerance: number;
  readonly candidates: number;
  /** `true` si hubo que aceptar la tolerancia ampliada. */
  readonly usedFallback: boolean;
}

const FALLBACK_FACTOR = 2;
/** Fallos seguidos, sin ningún tablero logrado, para dar un enfoque por inviable. */
const MAX_INITIAL_FAILURES = 6;

export function difficultySpread(boards: readonly Board[]): number {
  if (boards.length < 2) return 0;
  const totals = boards.map((b) => b.difficulty.total);
  const mean = totals.reduce((a, b) => a + b, 0) / totals.length;
  return (Math.max(...totals) - Math.min(...totals)) / mean;
}

/** Reparte las orientaciones de forma pareja: todos los tableros usan exactamente las mismas. */
export function createDirectionPlan(
  wordCount: number,
  directions: readonly Direction[],
  seed: string,
): Direction[] {
  const order = createRng(`plan|${seed}`).shuffle(directions);
  return Array.from({ length: wordCount }, (_, i) => order[i % order.length] as Direction);
}

/** El grupo de `count` tableros con dificultades más próximas entre sí. */
function tightestGroup(pool: readonly Board[], count: number): Board[] {
  const sorted = [...pool].sort((a, b) => a.difficulty.total - b.difficulty.total);
  let best = sorted.slice(0, count);
  for (let i = 1; i + count <= sorted.length; i++) {
    const group = sorted.slice(i, i + count);
    if (difficultySpread(group) < difficultySpread(best)) best = group;
  }
  return best;
}

/**
 * Genera tableros distintos y comparables para una partida. Cada ronda amplía el conjunto de
 * candidatos; se detiene cuando un grupo entra en la tolerancia. Agotadas las rondas acepta como
 * mucho el doble de tolerancia y, si ni así, falla de forma controlada.
 */
export function generateFairBoards(config: BoardConfig, options: FairOptions): FairBoards {
  const { seed, count, tolerance, maxRounds = 6 } = options;
  const perRound = count + 4;
  const plan = createDirectionPlan(config.words.length, config.directions, seed);
  const pool: Board[] = [];
  const grids = new Set<string>();
  let candidates = 0;
  let failures = 0;
  let planIsViable = true;
  let lastError: EngineError | null = null;

  for (let round = 0; round < maxRounds; round++) {
    for (let i = 0; i < perRound; i++) {
      const boardSeed = `${seed}:${candidates++}`;
      try {
        const board = generateBoard(
          config,
          planIsViable ? { seed: boardSeed, directionPlan: plan } : { seed: boardSeed },
        );
        const key = board.rows.join('');
        if (grids.has(key)) continue;
        grids.add(key);
        pool.push(board);
      } catch (error) {
        if (!(error instanceof EngineError) || error.code !== 'GENERATION_FAILED') throw error;
        lastError = error;
        failures++;
        if (pool.length === 0 && failures >= MAX_INITIAL_FAILURES) {
          // Con plan no cabe: se reparten las orientaciones libremente y decide la métrica.
          if (!planIsViable) throw error;
          planIsViable = false;
          failures = 0;
        }
      }
    }
    if (pool.length < count) continue;
    const boards = tightestGroup(pool, count);
    const spread = difficultySpread(boards);
    if (spread <= tolerance) {
      return {
        boards: createRng(`deal|${seed}`).shuffle(boards),
        spread,
        tolerance,
        candidates,
        usedFallback: false,
      };
    }
  }

  if (pool.length < count) {
    throw lastError ?? new EngineError('GENERATION_FAILED', 'No se pudieron generar los tableros.');
  }
  const boards = tightestGroup(pool, count);
  const spread = difficultySpread(boards);
  if (spread > tolerance * FALLBACK_FACTOR) {
    throw new EngineError('UNFAIR_BOARDS', 'No se lograron tableros equilibrados. Cambia la configuración.');
  }
  return {
    boards: createRng(`deal|${seed}`).shuffle(boards),
    spread,
    tolerance,
    candidates,
    usedFallback: true,
  };
}
