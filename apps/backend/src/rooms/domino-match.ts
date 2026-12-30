import { autoPlay, createMatch, legalMoves, mustDraw, nextHand, play, seating, seatsOf, sideOf, viewFrom } from '@sopa/domino-engine';
import type { Match, Move, Seat } from '@sopa/domino-engine';
import { DOMINO_BOTS } from '@sopa/shared';
import type { DominoGameView, DominoRoomConfig, DominoSeat } from '@sopa/shared';
import type { DominoState, PlayerState } from './state';

/** Lo que tarda la máquina en jugar: da tiempo a ver la mesa. */
export const BOT_MS = 2600;
/** Quien no tiene ficha pasa solo, tras dejar ver que le tocaba. */
export const PASS_MS = 1900;
/** Robar del pozo, ficha a ficha. */
export const DRAW_MS = 900;
/** Al empezar cada mano se baraja y se reparte: nadie juega hasta entonces. */
export const DEAL_MS = 1800;
/** Entre mano y mano se enseñan las fichas y los puntos. */
export const HAND_END_MS = 12_000;

interface Hooks {
  /** Solo en pruebas: acorta las esperas. */
  paceMs?: number | null | undefined;
  changed: (now: number) => void;
  changedFor: (player: PlayerState, now: number) => void;
  scored: () => void;
  finish: (now: number) => void;
}

const nothing = (): void => undefined;
const NO_HOOKS: Hooks = { changed: nothing, changedFor: nothing, scored: nothing, finish: nothing };

/** Las sillas libres las ocupa la máquina. */
export function newDominoState({ style, goal, bonuses, partner }: DominoRoomConfig, players: readonly PlayerState[], shuffle: string): DominoState {
  const seats = seating(style, partner).map((order) => players[order]?.id ?? null);
  return { match: createMatch(shuffle, { mode: style, goal, bonuses }), shuffle, seats, dueAt: 0 };
}

/** Mesa de Dominó. Las manos nunca salen del servidor hasta que acaba cada ronda: cada quien recibe solo la suya. */
export class DominoMatch {
  /** Tope de la partida, por si nadie jugara y todo fuera al límite de tiempo. */
  static readonly MAX_DURATION_MS = 4 * 60 * 60_000;

  constructor(
    private readonly config: DominoRoomConfig,
    private readonly state: DominoState,
    private readonly players: readonly PlayerState[],
    private readonly hooks: Hooks = NO_HOOKS,
  ) {}

  get deadline(): number {
    return this.state.dueAt;
  }

  begin(now: number): void {
    this.state.dueAt = now + this.wait();
  }

  /** Lo que toca al vencer la espera: repartir, cerrar la partida, pasar o jugar sin una persona. */
  tick(now: number, elapsed: number): void {
    const { state } = this;
    if (now < state.dueAt) return;
    const { match } = state;
    if (match.winner !== null) return this.hooks.finish(now);
    this.advance(match.end ? nextHand(match, state.shuffle) : autoPlay(match), now, elapsed);
  }

  play(playerId: string, move: Move, now: number, elapsed: number): void {
    const seat = this.seatOf(playerId);
    const player = this.players.find((p) => p.id === playerId);
    if (seat === null || player?.status !== 'active') return;
    const next = play(this.state.match, seat, move);
    if (next) this.advance(next, now, elapsed);
    else this.hooks.changedFor(player, now);
  }

  /** Alguien se fue: si le tocaba, la máquina no espera a que se agote su tiempo. */
  seatChanged(now: number): void {
    this.state.dueAt = Math.min(this.state.dueAt, now + this.wait());
    this.hooks.changed(now);
  }

  view(playerId: string): Pick<DominoGameView, 'game' | 'table' | 'seats' | 'turnEndsAt' | 'nextHandAt'> {
    const { match, dueAt } = this.state;
    return {
      game: 'domino',
      table: viewFrom(match, this.seatOf(playerId) ?? 0),
      seats: seatsOf(match.mode).map((s) => this.seat(s)),
      turnEndsAt: this.isDeciding() ? dueAt : null,
      nextHandAt: match.end ? dueAt : null,
    };
  }

  private advance(match: Match, now: number, elapsed: number): void {
    const { state } = this;
    const before = state.match;
    state.match = match;
    state.dueAt = now + this.wait();
    if (match.sheet.length !== before.sheet.length) {
      for (const seat of seatsOf(match.mode)) {
        const player = this.players.find((p) => p.id === state.seats[seat]);
        if (!player || player.status === 'abandoned') continue;
        const points = match.points[sideOf(match.mode, seat)] ?? 0;
        if (points !== player.valid) Object.assign(player, { valid: points, score: points, lastFoundMs: elapsed });
        // Desde aquí la victoria es suya, aunque se vaya antes de ver el resultado.
        if (match.winner === sideOf(match.mode, seat)) Object.assign(player, { status: 'finished', finishedMs: elapsed } satisfies Partial<PlayerState>);
      }
      this.hooks.scored();
    }
    this.hooks.changed(now);
  }

  private wait(): number {
    const { match } = this.state;
    const isDealing = match.line.length === 0;
    if (this.isDeciding()) return this.config.turnSec * 1000 + (isDealing ? DEAL_MS : 0);
    if (this.hooks.paceMs != null) return this.hooks.paceMs;
    if (match.end) return HAND_END_MS;
    if (mustDraw(match)) return DRAW_MS;
    return legalMoves(match, match.turn).length === 0 ? PASS_MS : BOT_MS + (isDealing ? DEAL_MS : 0);
  }

  /** ¿Le toca elegir ficha a una persona? */
  private isDeciding(): boolean {
    const { match } = this.state;
    return !match.end && !this.seat(match.turn).bot && legalMoves(match, match.turn).length > 0;
  }

  private seatOf(playerId: string): Seat | null {
    return seatsOf(this.state.match.mode).find((s) => this.state.seats[s] === playerId) ?? null;
  }

  private seat(seat: Seat): DominoSeat {
    const player = this.players.find((p) => p.id === this.state.seats[seat]);
    if (player) return { playerId: player.id, nickname: player.nickname, avatar: player.avatar, bot: player.status === 'abandoned' };
    return { playerId: null, nickname: DOMINO_BOTS[seat] ?? 'Máquina', avatar: 8 + seat, bot: true };
  }
}
