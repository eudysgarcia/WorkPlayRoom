import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type SoloKind = 'classic' | 'timed' | 'daily';

export interface SoloResult {
  id: string;
  kind: SoloKind;
  /** Agrupa partidas comparables entre sí para los récords. */
  recordKey: string;
  label: string;
  score: number;
  elapsedMs: number;
  found: number;
  total: number;
  completed: boolean;
  finishedAt: number;
}

interface StatsState {
  history: SoloResult[];
  records: Record<string, SoloResult>;
  games: number;
  completed: number;
  words: number;
  /** Desafíos diarios terminados, por fecha. */
  daily: Record<string, SoloResult>;
  record: (result: SoloResult, dailyDate?: string) => void;
}

/** A contrarreloj gana la puntuación; en lo demás, completar en menos tiempo. */
export function isBetter(a: SoloResult, b: SoloResult | undefined): boolean {
  if (a.kind === 'timed') return a.score > (b?.score ?? 0);
  return a.completed && (!b || a.elapsedMs < b.elapsedMs);
}

export const useStats = create<StatsState>()(
  persist(
    (set) => ({
      history: [],
      records: {},
      games: 0,
      completed: 0,
      words: 0,
      daily: {},
      record: (result, dailyDate) =>
        set((s) => {
          if (s.history.some((h) => h.id === result.id)) return s;
          return {
            history: [result, ...s.history].slice(0, 30),
            games: s.games + 1,
            completed: s.completed + (result.completed ? 1 : 0),
            words: s.words + result.found,
            records: isBetter(result, s.records[result.recordKey]) ? { ...s.records, [result.recordKey]: result } : s.records,
            daily: dailyDate ? { ...s.daily, [dailyDate]: result } : s.daily,
          };
        }),
    }),
    { name: 'sopa-boba:estadisticas', version: 1 },
  ),
);
