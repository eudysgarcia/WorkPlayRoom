import { cleanAnswer, DEFAULT_CATEGORIES, DEFAULT_EXCLUDED, drawLetters, fitsLetter, normalizeStopAnswer, TOP_POINTS } from '@sopa/stop-game-engine';
import type { StopCategoryId, StopPoints } from '@sopa/stop-game-engine';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { plural } from '../services/format';
import { randomId } from '../services/random';
import { COUNTDOWN_MS } from './clock';
import { isBetter, useTermineStats } from './stats';
import type { SoloResult } from './stats';

export interface TerminePrefs {
  categories: StopCategoryId[];
  /** 0: sin tiempo. */
  durationSec: number;
}

interface TermineSolo extends TerminePrefs {
  id: string;
  letter: string;
  startsAt: number;
  answers: string[];
  /** Hoja cerrada y a la espera de que la propia persona se ponga los puntos. */
  review: { elapsedMs: number; points: StopPoints[] } | null;
}

export interface TermineOutcome {
  result: SoloResult;
  letter: string;
  categories: StopCategoryId[];
  answers: string[];
  points: StopPoints[];
  isRecord: boolean;
  previousBest: SoloResult | null;
}

interface TermineState {
  prefs: TerminePrefs;
  game: TermineSolo | null;
  outcome: TermineOutcome | null;
  setPrefs: (prefs: Partial<TerminePrefs>) => void;
  start: () => void;
  write: (index: number, text: string) => void;
  /** Cierra la hoja. */
  close: () => void;
  mark: (index: number, points: StopPoints) => void;
  /** Guarda el resultado con los puntos puestos. */
  finish: () => void;
}

export const useTermine = create<TermineState>()(
  persist(
    (set, get) => ({
      prefs: { categories: [...DEFAULT_CATEGORIES], durationSec: 90 },
      game: null,
      outcome: null,
      setPrefs: (prefs) => set((s) => ({ prefs: { ...s.prefs, ...prefs } })),
      start: () => {
        const { prefs, outcome } = get();
        const id = randomId();
        // Dos letras: si la primera repite la de la ronda anterior, se usa la otra.
        const [first = 'A', second] = drawLetters(prefs.categories, DEFAULT_EXCLUDED, 2, id);
        set({ outcome: null, game: { ...prefs, id, letter: first === outcome?.letter ? (second ?? first) : first, startsAt: Date.now() + COUNTDOWN_MS, answers: prefs.categories.map(() => ''), review: null } });
      },
      write: (index, text) => set(({ game }) => ({ game: game && { ...game, answers: game.answers.with(index, text) } })),
      close: () => {
        const { game } = get();
        if (!game || game.review) return;
        const { startsAt, durationSec, letter } = game;
        const elapsed = Math.max(0, Date.now() - startsAt);
        const answers = game.answers.map((a) => (normalizeStopAnswer(a) ? cleanAnswer(a) : ''));
        set({
          game: {
            ...game,
            answers,
            // Solo es el punto de partida: cada quien corrige lo suyo.
            review: { elapsedMs: durationSec === 0 ? elapsed : Math.min(durationSec * 1000, elapsed), points: answers.map((a) => (fitsLetter(letter, a) ? TOP_POINTS : 0)) },
          },
        });
      },
      mark: (index, points) => set(({ game }) => ({ game: game?.review ? { ...game, review: { ...game.review, points: game.review.points.with(index, points) } } : game })),
      finish: () => {
        const { game } = get();
        if (!game?.review) return;
        const { categories, durationSec, letter, answers, review: { points, elapsedMs } } = game;
        const valid = points.filter((p) => p > 0).length;
        const score = points.reduce<number>((sum, p) => sum + p, 0);
        const result: SoloResult = {
          id: game.id,
          kind: 'timed',
          recordKey: `${categories.length}|${durationSec}`,
          label: `${plural(categories.length, 'categoría', 'categorías')} · ${durationSec === 0 ? 'sin tiempo' : `${durationSec} s`}`,
          score,
          elapsedMs,
          found: valid,
          total: categories.length,
          completed: valid === categories.length,
          finishedAt: Date.now(),
        };
        const previousBest = useTermineStats.getState().records[result.recordKey] ?? null;
        useTermineStats.getState().record(result);
        set({ game: null, outcome: { result, letter, categories, answers, points, previousBest, isRecord: isBetter(result, previousBest ?? undefined) } });
      },
    }),
    {
      name: 'termine:solitario',
      version: 2,
      // La versión 1 puntuaba con listas y no tenía revisión: solo se conservan las preferencias.
      migrate: (saved) => {
        const { prefs } = (saved ?? {}) as Partial<TermineState>;
        return (prefs ? { prefs } : {}) as TermineState;
      },
    },
  ),
);
