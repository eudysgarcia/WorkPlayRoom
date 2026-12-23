import { checkSelection, wordPoints } from '@sopa/engine';
import type { Cell } from '@sopa/engine';
import { DIFFICULTY_PRESETS } from '@sopa/shared';
import type { FoundWord, PuzzleConfig } from '@sopa/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { buildPuzzle, dailyConfig } from '../features/single-player/puzzle';
import type { Puzzle } from '../features/single-player/puzzle';
import { formatClock, localDateKey } from '../services/format';
import { randomId } from '../services/random';
import { isBetter, useStats } from './stats';
import type { SoloKind, SoloResult } from './stats';

interface SoloGame {
  id: string;
  kind: SoloKind;
  config: PuzzleConfig;
  seed: string;
  /** A contrarreloj, cada tablero completado da paso a otro. */
  round: number;
  startedAt: number;
  endsAt: number | null;
  found: FoundWord[];
  previousFound: number;
  score: number;
  dailyDate: string | null;
}

export interface SoloOutcome {
  result: SoloResult;
  isRecord: boolean;
  previousBest: SoloResult | null;
  pending: string[];
  config: PuzzleConfig;
  durationMs: number | null;
  dailyDate: string | null;
}

interface SoloState {
  game: SoloGame | null;
  outcome: SoloOutcome | null;
  start: (kind: 'classic' | 'timed', config: PuzzleConfig, durationMs: number | null) => void;
  startDaily: () => void;
  select: (start: Cell, end: Cell) => 'found' | 'miss' | 'repeated';
  /** Termina por tiempo o por decisión propia. */
  finish: (now: number) => void;
}

let cache: { key: string; puzzle: Puzzle } | null = null;

export function puzzleOf(game: Pick<SoloGame, 'id' | 'round' | 'config' | 'seed'>): Puzzle {
  const key = `${game.id}:${game.round}`;
  if (cache?.key !== key) cache = { key, puzzle: buildPuzzle(game.config, game.seed, game.round) };
  return cache.puzzle;
}

function describe(game: SoloGame): { recordKey: string; label: string } {
  const { difficulty, size, wordCount } = game.config;
  const level =
    difficulty === 'personalizada' ? `${size}×${size}, ${wordCount} palabras` : DIFFICULTY_PRESETS[difficulty].label;
  if (game.kind === 'daily') return { recordKey: 'daily', label: 'Desafío diario' };
  const minutes = game.endsAt ? formatClock(game.endsAt - game.startedAt) : '';
  return game.kind === 'timed'
    ? { recordKey: `timed|${level}|${minutes}`, label: `Contrarreloj ${minutes} · ${level}` }
    : { recordKey: `classic|${level}|${minutes}`, label: `Clásica · ${level}${minutes && ` · ${minutes}`}` };
}

function newGame(kind: SoloKind, config: PuzzleConfig, durationMs: number | null, dailyDate: string | null): SoloGame {
  const id = randomId();
  const seed = dailyDate ? `diario:${dailyDate}` : id;
  // Se construye antes de poner en marcha el reloj; lanza EngineError si la configuración no cabe.
  puzzleOf({ id, round: 0, config, seed });
  const startedAt = Date.now();
  return {
    id, kind, config, seed, round: 0, startedAt, endsAt: durationMs ? startedAt + durationMs : null, found: [],
    previousFound: 0, score: 0, dailyDate,
  };
}

export const useSolo = create<SoloState>()(
  persist(
    (set, get) => ({
      game: null,
      outcome: null,
      start: (kind, config, durationMs) => set({ game: newGame(kind, config, durationMs, null), outcome: null }),
      startDaily: () => {
        const date = localDateKey();
        const { game } = get();
        // Un intento por día: si ya está en marcha, se continúa.
        if (useStats.getState().daily[date] || game?.dailyDate === date) return;
        set({ game: newGame('daily', dailyConfig(date), null, date), outcome: null });
      },
      select: (start, end) => {
        const { game } = get();
        if (!game) return 'miss';
        const { board, words } = puzzleOf(game);
        const result = checkSelection(board, start, end, new Set(game.found.map((f) => f.letters)));
        if (!result.ok) return result.reason === 'ALREADY_FOUND' ? 'repeated' : 'miss';
        const { word } = result.placement;
        const points = wordPoints(word.letters.length);
        const found = [...game.found, { letters: word.letters, start: result.placement.start, end: result.placement.end, points }];
        const next = { ...game, found, score: game.score + points };
        if (found.length < words.length) set({ game: next });
        else if (game.kind === 'timed') {
          set({ game: { ...next, round: game.round + 1, found: [], previousFound: game.previousFound + found.length } });
        } else {
          set({ game: next });
          get().finish(Date.now());
        }
        return 'found';
      },
      finish: (now) => {
        const { game } = get();
        if (!game) return;
        const { words } = puzzleOf(game);
        const done = new Set(game.found.map((f) => f.letters));
        const end = game.endsAt ? Math.min(now, game.endsAt) : now;
        const result: SoloResult = {
          id: game.id,
          kind: game.kind,
          ...describe(game),
          score: game.score,
          elapsedMs: end - game.startedAt,
          found: game.previousFound + game.found.length,
          total: game.previousFound + words.length,
          completed: game.found.length === words.length,
          finishedAt: end,
        };
        const previousBest = useStats.getState().records[result.recordKey] ?? null;
        useStats.getState().record(result, game.dailyDate ?? undefined);
        set({
          game: null,
          outcome: {
            result,
            previousBest,
            isRecord: isBetter(result, previousBest ?? undefined),
            pending: words.filter((w) => !done.has(w.letters)).map((w) => w.display),
            config: game.config,
            durationMs: game.endsAt ? game.endsAt - game.startedAt : null,
            dailyDate: game.dailyDate,
          },
        });
      },
    }),
    { name: 'sopa-boba:solitario', version: 1 },
  ),
);
