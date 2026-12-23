import { clearNotes, NO_NOTES, pruneNotes, toggleNote } from '@sopa/sudoku-engine';
import type { Notes } from '@sopa/sudoku-engine';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const MAX_GAMES = 3;
const MAX_UNDO = 100;

interface GameNotes {
  id: string;
  notes: Notes;
  past: Notes[];
}

interface NotesState {
  games: GameNotes[];
  toggle: (gameId: string, cell: number, digit: number) => void;
  clear: (gameId: string, cell: number) => void;
  prune: (gameId: string, cell: number, digit: number) => void;
  undo: (gameId: string) => void;
}

/** Notas de las partidas en sala. Solo existen en el navegador de quien las escribe: nunca se envían. */
export const useNotes = create<NotesState>()(
  persist(
    (set) => {
      const edit = (id: string, change: (game: GameNotes) => GameNotes): void => {
        set(({ games }) => ({
          games: [change(games.find((g) => g.id === id) ?? { id, notes: NO_NOTES, past: [] }), ...games.filter((g) => g.id !== id)].slice(0, MAX_GAMES),
        }));
      };
      const write = (id: string, change: (notes: Notes) => Notes): void =>
        edit(id, (g) => ({ id, notes: change(g.notes), past: [...g.past, g.notes].slice(-MAX_UNDO) }));
      return {
        games: [],
        toggle: (id, cell, digit) => write(id, (n) => toggleNote(n, cell, digit)),
        clear: (id, cell) => write(id, (n) => clearNotes(n, cell)),
        // No se puede deshacer: acompaña a un número que ya confirmó el servidor.
        prune: (id, cell, digit) => edit(id, (g) => ({ id, notes: pruneNotes(g.notes, cell, digit), past: g.past.map((n) => pruneNotes(n, cell, digit)) })),
        undo: (id) => edit(id, (g) => ({ id, notes: g.past.at(-1) ?? g.notes, past: g.past.slice(0, -1) })),
      };
    },
    { name: 'suquika:notas', version: 1 },
  ),
);
