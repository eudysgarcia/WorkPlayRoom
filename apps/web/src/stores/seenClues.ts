import { clueKey } from '@sopa/crossword-engine';
import type { CrosswordView } from '@sopa/crossword-engine';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Unos 120 kB y más de 900 partidas medias. Al pasarse, se olvidan las más antiguas. */
const MAX_SEEN = 12_000;

interface SeenCluesState {
  /** De la más antigua a la más reciente. */
  keys: string[];
  add: (puzzle: Pick<CrosswordView, 'entries'>) => void;
}

/** Pistas de Cruzao que ya salieron en este navegador, jugando solo, en salas o en el reto diario. */
export const useSeenClues = create<SeenCluesState>()(
  persist(
    (set, get) => ({
      keys: [],
      add: ({ entries }) => {
        const { keys } = get();
        const known = new Set(keys.slice(-entries.length));
        const added = entries.map((e) => clueKey(e.clue));
        // Volver a la misma partida no cuenta otra vez.
        if (added.every((k) => known.has(k))) return;
        const again = new Set(added);
        set({ keys: [...keys.filter((k) => !again.has(k)), ...added].slice(-MAX_SEEN) });
      },
    }),
    { name: 'cruzao:pistas-vistas', version: 1 },
  ),
);
