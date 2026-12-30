import type { GameId } from '@sopa/shared';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { formatDuration } from '../services/format';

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
  /** Palabras, casillas o respuestas acertadas en total. */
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

/** Compara un resultado con el récord anterior del mismo nivel y modo. */
export function recordText(result: SoloResult, isRecord: boolean, previous: SoloResult | null): string {
  if (isRecord) return previous ? '¡Superaste tu récord personal!' : 'Es tu primer récord en este nivel.';
  if (!previous) return 'Completa el tablero para marcar tu primer récord.';
  return `Tu récord: ${result.kind === 'timed' ? `${previous.score} puntos` : formatDuration(previous.elapsedMs)}`;
}

const createStats = (name: string) => create<StatsState>()(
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
    { name, version: 1 },
  ),
);

/** Sopa Boba. */
export const useStats = createStats('sopa-boba:estadisticas');
export const useSuquikaStats = createStats('suquika:estadisticas');
export const useCruzaoStats = createStats('cruzao:estadisticas');
export const useTermineStats = createStats('termine:estadisticas');
export const useQuinceStats = createStats('quince:estadisticas');
export const useDominoStats = createStats('domino:estadisticas');
/** El Bingo solo se juega en sala: sin rivales no hay a quién ganarle. */
export type SoloGameId = Exclude<GameId, 'bingo'>;
export const STATS: Readonly<Record<SoloGameId, typeof useStats>> = {
  'sopa-boba': useStats, suquika: useSuquikaStats, cruzao: useCruzaoStats, termine: useTermineStats, quince: useQuinceStats, domino: useDominoStats,
};
export const hasSolo = (game: GameId): game is SoloGameId => game in STATS;
