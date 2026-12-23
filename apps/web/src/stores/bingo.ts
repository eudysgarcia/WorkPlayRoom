import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface BingoPrefs {
  /** Cantar las bolas en voz alta. */
  voice: boolean;
  setVoice: (voice: boolean) => void;
}

export const useBingo = create<BingoPrefs>()(
  persist((set) => ({ voice: false, setVoice: (voice) => set({ voice }) }), { name: 'bingo:ajustes', version: 1 }),
);
