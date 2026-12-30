import { autoPlay, chooseMove, createMatch, legalMoves, nextHand, play } from '@sopa/domino-engine';
import type { DominoGoal, Match, Move, Seat } from '@sopa/domino-engine';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { randomId } from '../services/random';
import { elapsedOf, newClock, paused, resumed } from './clock';
import type { PlayClock } from './clock';
import { isBetter, useDominoStats } from './stats';
import type { SoloResult } from './stats';

/** Jugando solo ocupas siempre la misma silla; la máquina, las otras tres. */
export const SOLO_SEAT: Seat = 0;

interface DominoGame extends PlayClock {
  id: string;
  match: Match;
}

export interface DominoOutcome {
  result: SoloResult;
  goal: DominoGoal;
  points: readonly [number, number];
  hands: number;
  isRecord: boolean;
  previousBest: SoloResult | null;
}

interface DominoSolo {
  prefs: { goal: DominoGoal; bonuses: boolean };
  game: DominoGame | null;
  outcome: DominoOutcome | null;
  setPrefs: (prefs: Partial<DominoSolo['prefs']>) => void;
  start: () => void;
  resume: () => void;
  pause: () => void;
  play: (move: Move) => void;
  /** Lo que ocurre sin que elijas: juega la máquina, pasa quien no lleva. */
  advance: () => void;
  /** Tras ver cómo quedó la mano: reparte otra o cierra la partida. */
  next: () => void;
  /** Cierra la partida como esté. */
  finish: () => void;
}

/** ¿Hay que esperar a que la persona elija o pulse algo? */
export const isWaiting = (match: Match): boolean => match.end !== null || (match.turn === SOLO_SEAT && legalMoves(match, SOLO_SEAT).length > 0);
export const isPassing = (match: Match): boolean => chooseMove(match, match.turn) === null;

export const useDomino = create<DominoSolo>()(
  persist(
    (set, get) => {
      const update = (match: Match): void => { set(({ game }) => ({ game: game && { ...game, match } })); };
      return {
        prefs: { goal: 200, bonuses: true },
        game: null,
        outcome: null,
        setPrefs: (prefs) => set((s) => ({ prefs: { ...s.prefs, ...prefs } })),
        start: () => {
          const id = randomId();
          set({ outcome: null, game: { id, match: createMatch(id, get().prefs), ...newClock(null) } });
        },
        resume: () => set(({ game }) => ({ game: game && resumed(game) })),
        pause: () => set(({ game }) => ({ game: game && paused(game) })),
        play: (move) => {
          const match = get().game?.match;
          const after = match && play(match, SOLO_SEAT, move);
          if (after) update(after);
        },
        advance: () => {
          const match = get().game?.match;
          if (match && !isWaiting(match)) update(autoPlay(match));
        },
        next: () => {
          const { game } = get();
          if (!game?.match.end) return;
          if (game.match.winner === null) update(nextHand(game.match, game.id));
          else get().finish();
        },
        finish: () => {
          const { game } = get();
          if (!game) return;
          const { match, id } = game;
          const now = Date.now();
          const result: SoloResult = {
            id,
            kind: 'classic',
            recordKey: `${match.goal}${match.bonuses ? '' : '|sin-premios'}`,
            label: `Individual · a ${match.goal}${match.bonuses ? '' : ' sin premios'}`,
            score: match.points[0],
            elapsedMs: elapsedOf(game, now),
            found: match.points[0],
            total: match.goal,
            completed: match.winner === 0,
            finishedAt: now,
          };
          const previousBest = useDominoStats.getState().records[result.recordKey] ?? null;
          useDominoStats.getState().record(result);
          set({ game: null, outcome: { result, goal: match.goal, points: match.points, hands: match.hand, previousBest, isRecord: isBetter(result, previousBest ?? undefined) } });
        },
      };
    },
    { name: 'domino:solitario', version: 1 },
  ),
);
