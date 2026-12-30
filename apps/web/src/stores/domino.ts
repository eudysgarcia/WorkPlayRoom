import { autoPlay, chooseMove, createMatch, legalMoves, mustDraw, nextHand, play, RULES, sideOf, upgradeMatch } from '@sopa/domino-engine';
import type { DominoGoal, DominoMode, Match, MatchConfig, Move, Seat } from '@sopa/domino-engine';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DOMINO_LABELS } from '../services/labels';
import { randomId } from '../services/random';
import { elapsedOf, newClock, paused, resumed } from './clock';
import type { PlayClock } from './clock';
import { isBetter, useDominoStats } from './stats';
import type { SoloResult } from './stats';

/** Jugando solo ocupas siempre la misma silla; la máquina, las demás. */
export const SOLO_SEAT: Seat = 0;

/** Lo que piensa la máquina antes de jugar. */
export const PACES = { tranquilo: 3600, normal: 2400, rapido: 1200 } as const;
export type Pace = keyof typeof PACES;
/** Cómo se ve la mesa: madera, tapete y lo que hay alrededor. */
export const TABLE_THEMES = ['colmado', 'playa', 'noche'] as const;
export type TableTheme = (typeof TABLE_THEMES)[number];

interface DominoGame extends PlayClock {
  id: string;
  match: Match;
}

export interface DominoOutcome {
  result: SoloResult;
  mode: DominoMode;
  goal: DominoGoal;
  points: readonly number[];
  hands: number;
  winner: number | null;
  isRecord: boolean;
  previousBest: SoloResult | null;
}

interface Prefs extends MatchConfig { pace: Pace; theme: TableTheme }

interface DominoSolo {
  prefs: Prefs;
  game: DominoGame | null;
  outcome: DominoOutcome | null;
  setPrefs: (prefs: Partial<Prefs>) => void;
  start: () => void;
  resume: () => void;
  pause: () => void;
  play: (move: Move) => void;
  /** Lo que ocurre sin que elijas: juega la máquina, y roba o pasa quien no lleva. */
  advance: () => void;
  /** Tras ver cómo quedó la mano: reparte otra o cierra la partida. */
  next: () => void;
  /** Cierra la partida como esté. */
  finish: () => void;
}

/** ¿Hay que esperar a que la persona elija o pulse algo? */
export const isWaiting = (match: Match): boolean => match.end !== null || (match.turn === SOLO_SEAT && legalMoves(match, SOLO_SEAT).length > 0);

/** Lo que tarda en ocurrir lo siguiente. Barajar y repartir también lleva su tiempo. */
export function delayOf(match: Match, pace: Pace): number {
  const base = PACES[pace];
  if (mustDraw(match)) return base * 0.4;
  if (chooseMove(match, match.turn) === null) return base * 0.75;
  // Como en la mesa, unas jugadas se piensan más que otras.
  const doubt = 0.75 + 0.15 * (legalMoves(match, match.turn).length % 4);
  return base * doubt + (match.line.length === 0 ? 1600 : 0);
}

const DEFAULTS: Prefs = { mode: 'parejas', goal: 200, bonuses: true, pace: 'normal', theme: 'colmado' };

export const useDomino = create<DominoSolo>()(
  persist(
    (set, get) => {
      const update = (match: Match): void => { set(({ game }) => ({ game: game && { ...game, match } })); };
      return {
        prefs: DEFAULTS,
        game: null,
        outcome: null,
        // Cada modo se juega a lo suyo mientras no se elija otra cosa.
        setPrefs: (prefs) => set((s) => ({ prefs: { ...s.prefs, ...(prefs.mode && prefs.mode !== s.prefs.mode ? { goal: RULES[prefs.mode].goal } : {}), ...prefs } })),
        start: () => {
          const id = randomId();
          const { mode, goal, bonuses } = get().prefs;
          set({ outcome: null, game: { id, match: createMatch(id, { mode, goal, bonuses }), ...newClock(null) } });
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
          const { mode, goal, winner } = match;
          const now = Date.now();
          const mine = match.points[sideOf(mode, SOLO_SEAT)] ?? 0;
          const plain = RULES[mode].bonuses.length > 0 && !match.bonuses;
          const result: SoloResult = {
            id,
            kind: 'classic',
            recordKey: `${mode === 'parejas' ? '' : `${mode}|`}${goal}${plain ? '|sin-premios' : ''}`,
            label: `${DOMINO_LABELS[mode]} · a ${goal}${plain ? ' sin premios' : ''}`,
            score: mine,
            elapsedMs: elapsedOf(game, now),
            found: mine,
            total: goal,
            completed: winner === sideOf(mode, SOLO_SEAT),
            finishedAt: now,
          };
          const previousBest = useDominoStats.getState().records[result.recordKey] ?? null;
          useDominoStats.getState().record(result);
          set({ game: null, outcome: { result, mode, goal, points: match.points, hands: match.hand, winner, previousBest, isRecord: isBetter(result, previousBest ?? undefined) } });
        },
      };
    },
    {
      name: 'domino:solitario',
      version: 2,
      // v1: solo parejas. La partida a medias se conserva; el último resultado, no.
      migrate: (saved) => {
        const { prefs, game } = saved as Pick<DominoSolo, 'prefs' | 'game'>;
        return { prefs: { ...DEFAULTS, ...prefs }, game: game && { ...game, match: upgradeMatch(game.match) }, outcome: null } as unknown as DominoSolo;
      },
    },
  ),
);
