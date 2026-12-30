import { cellsOf, CROSSWORD_THEMES, generateCrosswordV1, scoreCrossword, solutionOf } from '@sopa/crossword-engine';
import type { CrosswordEntry, CrosswordHelp, CrosswordLevel, CrosswordPuzzle, CrosswordScoreLine, CrosswordTheme } from '@sopa/crossword-engine';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { formatClock } from '../services/format';
import { LEVEL_LABELS } from '../services/labels';
import { randomId } from '../services/random';
import { elapsedOf, hasStarted, newClock, paused, resumed } from './clock';
import type { PlayClock } from './clock';
import { withCell } from './drafts';
import type { Cells } from './drafts';
import { useSeenClues } from './seenClues';
import { isBetter, useCruzaoStats } from './stats';
import type { SoloResult } from './stats';

const MAX_UNDO = 200;

interface CruzaoGame extends PlayClock {
  id: string;
  level: CrosswordLevel;
  theme: CrosswordTheme;
  /** Se guarda entero: el banco puede cambiar entre una visita y otra. */
  puzzle: CrosswordPuzzle;
  letters: Cells;
  /** Puestas por una ayuda: correctas y fijas. */
  revealed: number[];
  /** Palabras que resolvió una ayuda: no puntúan. */
  given: number[];
  /** Señaladas por la última comprobación. */
  flagged: number[];
  helps: CrosswordHelp[];
  past: Cells[];
}

export type CruzaoEnding = 'solved' | 'time' | 'quit';

export interface CruzaoOutcome {
  result: SoloResult;
  level: CrosswordLevel;
  theme: CrosswordTheme;
  limitMs: number | null;
  ending: CruzaoEnding;
  helps: number;
  lines: CrosswordScoreLine[];
  /** Pistas que quedaron sin resolver, con su respuesta. */
  missing: { clue: string; display: string }[];
  isRecord: boolean;
  previousBest: SoloResult | null;
}

interface CruzaoState {
  game: CruzaoGame | null;
  outcome: CruzaoOutcome | null;
  start: (level: CrosswordLevel, theme: CrosswordTheme, limitMs: number | null) => Promise<void>;
  resume: () => void;
  pause: () => void;
  /** Escribe en una casilla; `null` la borra. */
  write: (cell: number, letter: string | null) => void;
  clearWord: (entry: number) => void;
  undo: () => void;
  /** Cuántas letras de la palabra están mal; `null` si no hay nada escrito. */
  check: (entry: number) => number | null;
  revealLetter: (cell: number) => boolean;
  revealWord: (entry: number) => boolean;
  finish: (ending: CruzaoEnding) => void;
}

let cache: { key: string; puzzle: CrosswordPuzzle; solution: ReadonlyMap<number, string> } | null = null;
export function crosswordOf({ id, puzzle }: Pick<CruzaoGame, 'id' | 'puzzle'>): { puzzle: CrosswordPuzzle; solution: ReadonlyMap<number, string> } {
  if (cache?.key !== id) {
    cache = { key: id, puzzle, solution: solutionOf(puzzle) };
  }
  return cache;
}

/** El banco pesa: se descarga aparte, y una sola vez. */
export const loadBank = () => import('@sopa/crossword-engine/bank');

export const themeName = (theme: string): string => CROSSWORD_THEMES.find((t) => t.id === theme)?.label ?? 'Todos los temas';

const isSolved = (puzzle: CrosswordPuzzle, entry: CrosswordEntry, letters: Cells): boolean =>
  cellsOf(puzzle, entry).every((cell, i) => letters[cell] === entry.answer[i]);

export const useCruzao = create<CruzaoState>()(
  persist(
    (set, get) => {
      /** Guarda el cambio y cierra la partida si el tablero quedó resuelto. */
      const settle = (game: CruzaoGame): void => {
        set({ game });
        const { solution } = crosswordOf(game);
        if ([...solution].every(([cell, letter]) => game.letters[cell] === letter)) get().finish('solved');
      };
      const changed = (game: CruzaoGame, letters: Cells): CruzaoGame => ({
        ...game, letters, past: [...game.past, game.letters].slice(-MAX_UNDO), flagged: game.flagged.filter((c) => letters[c] === game.letters[c]),
      });
      const playing = (): CruzaoGame | null => {
        const { game } = get();
        return game && hasStarted(game) ? game : null;
      };
      return {
        game: null,
        outcome: null,
        start: async (level, theme, limitMs) => {
          const { generateCrossword } = await loadBank();
          const id = randomId();
          const puzzle = generateCrossword(level, theme, id, useSeenClues.getState().keys);
          useSeenClues.getState().add(puzzle);
          set({ outcome: null, game: { id, level, theme, puzzle, ...newClock(limitMs), letters: {}, revealed: [], given: [], flagged: [], helps: [], past: [] } });
        },
        resume: () => set(({ game }) => ({ game: game && resumed(game) })),
        pause: () => set(({ game }) => ({ game: game && paused(game) })),
        write: (cell, letter) => {
          const game = playing();
          if (!game || game.revealed.includes(cell) || !crosswordOf(game).solution.has(cell) || (game.letters[cell] ?? null) === letter) return;
          settle(changed(game, withCell(game.letters, cell, letter)));
        },
        clearWord: (id) => {
          const game = playing();
          const entry = game && crosswordOf(game).puzzle.entries[id];
          if (!game || !entry) return;
          const cells = cellsOf(crosswordOf(game).puzzle, entry).filter((c) => game.letters[c] && !game.revealed.includes(c));
          if (cells.length > 0) set({ game: changed(game, Object.fromEntries(Object.entries(game.letters).filter(([c]) => !cells.includes(Number(c))))) });
        },
        undo: () => {
          const game = playing();
          const last = game?.past.at(-1);
          if (!game || !last) return;
          // Lo revelado se queda: la ayuda ya se cobró.
          const kept = Object.fromEntries(game.revealed.map((c) => [c, game.letters[c] ?? '']));
          settle({ ...game, letters: { ...last, ...kept }, past: game.past.slice(0, -1), flagged: [] });
        },
        check: (id) => {
          const game = playing();
          if (!game) return null;
          const { puzzle, solution } = crosswordOf(game);
          const entry = puzzle.entries[id];
          const written = entry ? cellsOf(puzzle, entry).filter((c) => game.letters[c]) : [];
          if (written.length === 0) return null;
          const wrong = written.filter((c) => game.letters[c] !== solution.get(c));
          set({ game: { ...game, helps: [...game.helps, 'check'], flagged: [...new Set([...game.flagged.filter((c) => !written.includes(c)), ...wrong])] } });
          return wrong.length;
        },
        revealLetter: (cell) => {
          const game = playing();
          const letter = game && crosswordOf(game).solution.get(cell);
          if (!game || !letter || game.revealed.includes(cell)) return false;
          settle({ ...changed(game, { ...game.letters, [cell]: letter }), helps: [...game.helps, 'letter'], revealed: [...game.revealed, cell] });
          return true;
        },
        revealWord: (id) => {
          const game = playing();
          if (!game) return false;
          const { puzzle } = crosswordOf(game);
          const entry = puzzle.entries[id];
          if (!entry || isSolved(puzzle, entry, game.letters)) return false;
          const cells = cellsOf(puzzle, entry);
          const letters = { ...game.letters, ...Object.fromEntries(cells.map((c, i) => [c, entry.answer[i] ?? ''])) };
          settle({ ...changed(game, letters), helps: [...game.helps, 'word'], given: [...game.given, id], revealed: [...new Set([...game.revealed, ...cells])] });
          return true;
        },
        finish: (ending) => {
          const { game } = get();
          if (!game) return;
          const now = Date.now();
          const { puzzle } = crosswordOf(game);
          const { level, theme, limitMs } = game;
          const solved = puzzle.entries.filter((e) => isSolved(puzzle, e, game.letters));
          const elapsedMs = elapsedOf(game, now);
          const score = scoreCrossword({
            level, completed: ending === 'solved', letters: solved.filter((e) => !game.given.includes(e.id)).reduce((sum, e) => sum + e.length, 0), elapsedMs, helps: game.helps,
          });
          const name = LEVEL_LABELS[level];
          const result: SoloResult = {
            id: game.id,
            kind: limitMs === null ? 'classic' : 'timed',
            recordKey: limitMs === null ? level : `timed|${level}|${limitMs}`,
            label: limitMs === null ? `Individual · ${name}` : `Contrarreloj ${formatClock(limitMs)} · ${name}`,
            score: score.total,
            elapsedMs,
            found: solved.length,
            total: puzzle.entries.length,
            // Un tablero que resolvió una ayuda no marca récord de tiempo.
            completed: ending === 'solved' && game.given.length === 0,
            finishedAt: now,
          };
          const previousBest = useCruzaoStats.getState().records[result.recordKey] ?? null;
          useCruzaoStats.getState().record(result);
          set({
            game: null,
            outcome: {
              result, level, theme, limitMs, ending, helps: game.helps.length, lines: score.lines, previousBest,
              missing: puzzle.entries.filter((e) => !solved.includes(e)).map(({ clue, display }) => ({ clue, display })),
              isRecord: isBetter(result, previousBest ?? undefined),
            },
          });
        },
      };
    },
    {
      name: 'cruzao:solitario',
      version: 2,
      migrate: (saved) => {
        const { game, outcome } = saved as Pick<CruzaoState, 'game' | 'outcome'>;
        // La versión 1 no guardaba el tablero: salía del banco de entonces.
        return { game: game && { ...game, puzzle: generateCrosswordV1(game.level, game.theme, game.id) }, outcome };
      },
    },
  ),
);
