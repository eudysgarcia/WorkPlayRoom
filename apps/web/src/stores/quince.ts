import { createSlide, inPlace, isSolved, newRun, playTaps, tileCount } from '@sopa/fifteen-engine';
import type { SlideRun, SlideSize } from '@sopa/fifteen-engine';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { randomId } from '../services/random';
import { elapsedOf, newClock, paused, resumed } from './clock';
import type { PlayClock } from './clock';
import { isBetter, useQuinceStats } from './stats';
import type { SoloResult } from './stats';

interface QuinceGame extends PlayClock, SlideRun {
  id: string;
  size: SlideSize;
}

export interface QuinceOutcome {
  result: SoloResult;
  size: SlideSize;
  moves: number;
  isRecord: boolean;
  previousBest: SoloResult | null;
}

interface QuinceState {
  size: SlideSize;
  game: QuinceGame | null;
  outcome: QuinceOutcome | null;
  start: (size: SlideSize) => void;
  resume: () => void;
  pause: () => void;
  /** `false` si esa ficha no se puede mover. */
  tap: (cell: number) => boolean;
  /** Cierra la partida con el tablero como esté. */
  finish: () => void;
}

export const useQuince = create<QuinceState>()(
  persist(
    (set, get) => ({
      size: 4,
      game: null,
      outcome: null,
      start: (size) => {
        const id = randomId();
        set({ size, outcome: null, game: { id, size, ...newRun(createSlide(size, id)), ...newClock(null) } });
      },
      resume: () => set(({ game }) => ({ game: game && resumed(game) })),
      pause: () => set(({ game }) => ({ game: game && paused(game) })),
      tap: (cell) => {
        const { game } = get();
        const run = game && playTaps(game, game.size, [cell]);
        if (!run) return false;
        set({ game: { ...game, ...run } });
        if (isSolved(run.tiles)) get().finish();
        return true;
      },
      finish: () => {
        const { game } = get();
        if (!game) return;
        const now = Date.now();
        const result: SoloResult = {
          id: game.id,
          kind: 'classic',
          recordKey: String(game.size),
          label: `Individual · ${game.size}×${game.size}`,
          // Quince no da puntos: cuentan el tiempo y los movimientos.
          score: 0,
          elapsedMs: elapsedOf(game, now),
          found: inPlace(game.tiles),
          total: tileCount(game.size),
          completed: isSolved(game.tiles),
          finishedAt: now,
        };
        const previousBest = useQuinceStats.getState().records[result.recordKey] ?? null;
        useQuinceStats.getState().record(result);
        set({ game: null, outcome: { result, size: game.size, moves: game.moves, previousBest, isRecord: isBetter(result, previousBest ?? undefined) } });
      },
    }),
    { name: 'quince:solitario', version: 1 },
  ),
);
