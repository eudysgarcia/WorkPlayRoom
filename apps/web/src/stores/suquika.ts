import {
  candidatesOf, clearNotes, emptyCells, generateSudoku, isGiven, MAX_HINTS, MAX_MISTAKES, mergeGrid, NO_NOTES, pruneNotes, scoreSudoku, toggleNote,
} from '@sopa/sudoku-engine';
import type { HintKind, Notes, ScoreLine, SudokuBoard, SudokuLevel } from '@sopa/sudoku-engine';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { formatClock } from '../services/format';
import { randomId } from '../services/random';
import { LEVEL_LABELS } from '../services/labels';
import { elapsedOf, hasStarted, newClock, paused, resumed } from './clock';
import type { PlayClock } from './clock';
import { isBetter, useSuquikaStats } from './stats';
import type { SoloResult } from './stats';

const MAX_UNDO = 200;

type Entries = Readonly<Record<number, number>>;

export interface SuquikaPrefs {
  /** `instant`: cada error se ve al momento. `verify`: solo al pulsar Verificar o al llenar el tablero. */
  feedback: 'instant' | 'verify';
  /** Quita de las notas las cifras que ya no caben al colocar un número. */
  autoNotes: boolean;
  /** Con vidas, el tercer error acaba la partida. */
  lives: boolean;
}

interface SuquikaGame extends PlayClock {
  id: string;
  level: SudokuLevel;
  feedback: SuquikaPrefs['feedback'];
  lives: boolean;
  entries: Entries;
  notes: Notes;
  /** Errores ya cobrados, como `casilla:cifra`. Borrar o deshacer no los devuelve. */
  missed: string[];
  /** Errores a la vista. */
  flagged: number[];
  hints: HintKind[];
  /** Casillas que ya sumaron a la racha: repetirlas no la alarga. */
  credited: number[];
  streak: number;
  bestStreak: number;
  past: { entries: Entries; notes: Notes }[];
}

export type SuquikaEnding = 'solved' | 'mistakes' | 'time' | 'quit';

export interface SuquikaOutcome {
  result: SoloResult;
  level: SudokuLevel;
  limitMs: number | null;
  ending: SuquikaEnding;
  mistakes: number;
  hints: number;
  lines: ScoreLine[];
  isRecord: boolean;
  previousBest: SoloResult | null;
}

interface SuquikaState {
  prefs: SuquikaPrefs;
  game: SuquikaGame | null;
  outcome: SuquikaOutcome | null;
  setPrefs: (prefs: Partial<SuquikaPrefs>) => void;
  start: (level: SudokuLevel, limitMs: number | null) => void;
  resume: () => void;
  pause: () => void;
  place: (cell: number, digit: number) => 'correct' | 'wrong' | 'placed' | 'ignored';
  note: (cell: number, digit: number) => void;
  erase: (cell: number) => void;
  undo: () => void;
  /** Cuántas entradas estaban mal. */
  verify: () => number;
  hint: (kind: HintKind, cell: number) => boolean;
  finish: (ending: SuquikaEnding) => void;
}

let cache: { id: string; board: SudokuBoard } | null = null;

/** Determinista: basta guardar el identificador para reconstruir el tablero al recargar. */
export function sudokuOf(game: Pick<SuquikaGame, 'id' | 'level'>): SudokuBoard {
  if (cache?.id !== game.id) cache = { id: game.id, board: generateSudoku(game.level, game.id) };
  return cache.board;
}

const isRight = (game: SuquikaGame, cell: number): boolean => String(game.entries[cell]) === sudokuOf(game).solution[cell];
export const correctCells = (game: SuquikaGame): number[] => Object.keys(game.entries).map(Number).filter((c) => isRight(game, c));
/** Pistas y aciertos, sin los errores: base para razonar el siguiente paso. */
export const soundGrid = (game: SuquikaGame): string =>
  mergeGrid(sudokuOf(game).puzzle, correctCells(game).map((c) => [c, game.entries[c] ?? 0] as const));

export const useSuquika = create<SuquikaState>()(
  persist(
    (set, get) => {
      const withPast = (game: SuquikaGame): SuquikaGame => ({ ...game, past: [...game.past, { entries: game.entries, notes: game.notes }].slice(-MAX_UNDO) });
      /** Cobra los errores nuevos y cierra la partida si toca. */
      const settle = (game: SuquikaGame): void => {
        set({ game });
        const { puzzle } = sudokuOf(game);
        if (game.lives && game.missed.length >= MAX_MISTAKES) get().finish('mistakes');
        else if (correctCells(game).length === emptyCells(puzzle)) get().finish('solved');
      };
      return {
        prefs: { feedback: 'instant', autoNotes: true, lives: true },
        game: null,
        outcome: null,
        setPrefs: (prefs) => set((s) => ({ prefs: { ...s.prefs, ...prefs } })),
        start: (level, limitMs) => {
          const id = randomId();
          sudokuOf({ id, level });
          set({
            outcome: null,
            game: {
              id, level, feedback: get().prefs.feedback, lives: get().prefs.lives, ...newClock(limitMs),
              entries: {}, notes: NO_NOTES, missed: [], flagged: [], hints: [], credited: [], streak: 0, bestStreak: 0, past: [],
            },
          });
        },
        resume: () => set(({ game }) => ({ game: game && resumed(game) })),
        pause: () => set(({ game }) => ({ game: game && paused(game) })),
        place: (cell, digit) => {
          const { game, prefs } = get();
          if (!game || !hasStarted(game)) return 'ignored';
          const { puzzle, solution } = sudokuOf(game);
          const instant = game.feedback === 'instant';
          if (isGiven(puzzle, cell) || game.entries[cell] === digit || (instant && isRight(game, cell))) return 'ignored';
          const right = solution[cell] === String(digit);
          const next: SuquikaGame = {
            ...withPast(game),
            entries: { ...game.entries, [cell]: digit },
            notes: prefs.autoNotes && (right || !instant) ? pruneNotes(game.notes, cell, digit) : clearNotes(game.notes, cell),
            flagged: game.flagged.filter((c) => c !== cell),
          };
          if (!instant) {
            set({ game: next });
            if (Object.keys(next.entries).length === emptyCells(puzzle)) get().verify();
            return 'placed';
          }
          if (right) {
            const streak = game.credited.includes(cell) ? game.streak : game.streak + 1;
            settle({ ...next, streak, bestStreak: Math.max(streak, game.bestStreak), credited: [...new Set([...game.credited, cell])] });
            return 'correct';
          }
          const key = `${cell}:${digit}`;
          settle({ ...next, streak: 0, flagged: [...next.flagged, cell], missed: game.missed.includes(key) ? game.missed : [...game.missed, key] });
          return 'wrong';
        },
        note: (cell, digit) => {
          const { game } = get();
          if (!game || !hasStarted(game) || isGiven(sudokuOf(game).puzzle, cell) || game.entries[cell]) return;
          set({ game: { ...withPast(game), notes: toggleNote(game.notes, cell, digit) } });
        },
        erase: (cell) => {
          const { game } = get();
          if (!game || (game.feedback === 'instant' && isRight(game, cell))) return;
          if (!game.entries[cell] && !game.notes[cell]?.length) return;
          const entries = Object.fromEntries(Object.entries(game.entries).filter(([c]) => Number(c) !== cell));
          set({ game: { ...withPast(game), entries, notes: game.entries[cell] ? game.notes : clearNotes(game.notes, cell), flagged: game.flagged.filter((c) => c !== cell) } });
        },
        undo: () => {
          const { game } = get();
          const last = game?.past.at(-1);
          if (!game || !last) return;
          const back = { ...game, ...last, past: game.past.slice(0, -1) };
          // Un error que reaparece al deshacer sigue marcado: ya se cobró.
          const flagged = Object.entries(back.entries).flatMap(([c, d]) => (game.missed.includes(`${c}:${d}`) ? [Number(c)] : []));
          set({ game: { ...back, flagged } });
        },
        verify: () => {
          const { game } = get();
          if (!game) return 0;
          const flagged = Object.keys(game.entries).map(Number).filter((c) => !isRight(game, c));
          const missed = [...new Set([...game.missed, ...flagged.map((c) => `${c}:${game.entries[c] ?? 0}`)])];
          settle({ ...game, flagged, missed: game.lives ? missed.slice(0, MAX_MISTAKES) : missed });
          return flagged.length;
        },
        hint: (kind, cell) => {
          const { game, prefs } = get();
          if (!game || !hasStarted(game) || game.hints.length >= MAX_HINTS) return false;
          const { puzzle, solution } = sudokuOf(game);
          const used = { ...withPast(game), hints: [...game.hints, kind] };
          if (kind === 'logic') {
            set({ game: { ...used, past: game.past } });
            return true;
          }
          if (isGiven(puzzle, cell) || isRight(game, cell)) return false;
          const entries = Object.fromEntries(Object.entries(game.entries).filter(([c]) => Number(c) !== cell));
          const flagged = game.flagged.filter((c) => c !== cell);
          if (kind === 'candidates') {
            set({ game: { ...used, entries, flagged, notes: { ...game.notes, [cell]: candidatesOf(soundGrid({ ...game, entries }), cell) } } });
            return true;
          }
          const digit = Number(solution[cell]);
          settle({
            ...used, flagged, entries: { ...entries, [cell]: digit }, credited: [...new Set([...game.credited, cell])],
            notes: prefs.autoNotes ? pruneNotes(game.notes, cell, digit) : clearNotes(game.notes, cell),
          });
          return true;
        },
        finish: (ending) => {
          const { game } = get();
          if (!game) return;
          const now = Date.now();
          const total = emptyCells(sudokuOf(game).puzzle);
          const found = correctCells(game).length;
          const { level, limitMs, lives } = game;
          const base = limitMs === null ? level : `timed|${level}|${limitMs}`;
          const elapsedMs = elapsedOf(game, now);
          const score = scoreSudoku({
            level, completed: ending === 'solved', progress: found / total, elapsedMs, mistakes: game.missed.length, hints: game.hints, bestStreak: game.bestStreak,
          });
          const name = LEVEL_LABELS[level];
          const result: SoloResult = {
            id: game.id,
            kind: limitMs === null ? 'classic' : 'timed',
            // Sin vidas se puede probar a ciegas: sus récords van aparte.
            recordKey: lives ? base : `sin-vidas|${base}`,
            label: `${limitMs === null ? 'Individual' : `Contrarreloj ${formatClock(limitMs)}`} · ${name}${lives ? '' : ' · sin vidas'}`,
            score: score.total,
            elapsedMs,
            found,
            total,
            completed: ending === 'solved',
            finishedAt: now,
          };
          const previousBest = useSuquikaStats.getState().records[result.recordKey] ?? null;
          useSuquikaStats.getState().record(result);
          set({
            game: null,
            outcome: {
              result, level, limitMs, ending, mistakes: game.missed.length, hints: game.hints.length, lines: score.lines, previousBest,
              isRecord: isBetter(result, previousBest ?? undefined),
            },
          });
        },
      };
    },
    {
      name: 'suquika:solitario',
      version: 3,
      // La versión 1 guardaba partidas sin vidas ni historial, imposibles de continuar. Se conservan las preferencias.
      // La 2 no distinguía partidas con y sin vidas: todas las tenían.
      migrate: (saved, version) => {
        const { prefs, game, outcome } = (saved ?? {}) as Partial<SuquikaState>;
        return {
          ...(prefs && { prefs: { ...prefs, lives: true } }),
          ...(version === 2 && { game: game ? { ...game, lives: true } : null, outcome: outcome ?? null }),
        } as SuquikaState;
      },
    },
  ),
);
