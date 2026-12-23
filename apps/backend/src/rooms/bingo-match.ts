import { BALLS, bestLine, cellsIn, drawOrder, FREE_CELL, hasBingo } from '@sopa/bingo-engine';
import type { BingoCard } from '@sopa/bingo-engine';
import type { BingoGameView, BingoRoomConfig, FinishReason } from '@sopa/shared';
import type { BingoState, PlayerState } from './state';

/** Lo que tarda la primera bola: da tiempo a mirar el cartón. */
export const FIRST_BALL_MS = 2500;
/** Con todas las bolas fuera, lo que se espera a que alguien cante. */
export const LAST_CALL_MS = 30_000;
/** Bolas que espera quien canta sin tener bingo. */
export const FALSE_CALL_BALLS = 2;

interface Hooks {
  /** Solo en pruebas: acorta el ritmo. */
  ballMs?: number | null | undefined;
  /** Salió una bola: todos deben verla. */
  changed: (now: number) => void;
  /** Cambió algo que solo ve esa persona. */
  changedFor: (player: PlayerState, now: number) => void;
  progress: () => void;
  won: (player: PlayerState, now: number) => void;
  finish: (reason: FinishReason, now: number) => void;
}

const nothing = (): void => undefined;
const NO_HOOKS: Hooks = { changed: nothing, changedFor: nothing, progress: nothing, won: nothing, finish: nothing };

export const newBingoState = (seed: string): BingoState => ({ order: drawOrder(seed), drawn: 0, nextBallAt: 0, marked: {}, blockedUntil: {} });

/** Sorteo de una partida de Bingo. El orden de las bolas nunca sale del servidor: solo las que ya se cantaron. */
export class BingoMatch {
  constructor(
    private readonly config: BingoRoomConfig,
    private readonly state: BingoState,
    private readonly hooks: Hooks = NO_HOOKS,
  ) {}

  /** Tope de la partida, por si algo impidiera avanzar. */
  static maxDuration = ({ paceSec }: BingoRoomConfig): number => FIRST_BALL_MS + BALLS * paceSec * 1000 + LAST_CALL_MS + 60_000;

  get deadline(): number {
    return this.state.nextBallAt;
  }

  begin(players: readonly PlayerState[], now: number): void {
    this.state.nextBallAt = now + FIRST_BALL_MS;
    for (const p of players) p.valid = bestLine(this.config.pattern, []).found;
  }

  tick(now: number): void {
    const { state } = this;
    if (now < state.nextBallAt) return;
    if (state.drawn >= BALLS) return this.hooks.finish('time', now);
    state.drawn++;
    state.nextBallAt = now + (state.drawn === BALLS ? LAST_CALL_MS : (this.hooks.ballMs ?? this.config.paceSec * 1000));
    this.hooks.changed(now);
  }

  /** Solo se marca lo que ya salió; lo demás se descarta sin más. */
  mark(player: PlayerState, board: BingoCard, cell: number, elapsed: number, now: number): void {
    const { state } = this;
    const marked = state.marked[player.id] ?? [];
    if (cell === FREE_CELL || marked.includes(cell) || !cellsIn(board, this.called()).includes(cell)) return;
    state.marked[player.id] = [...marked, cell];
    const { found } = bestLine(this.config.pattern, [...marked, cell]);
    if (found > player.valid) {
      player.valid = found;
      player.lastFoundMs = elapsed;
      this.hooks.progress();
    }
    this.hooks.changedFor(player, now);
  }

  /** «¡Bingo!»: gana la primera persona que lo canta con la figura marcada. En falso, toca esperar. */
  claim(player: PlayerState, now: number): void {
    const { state } = this;
    if (this.blockedFor(player.id) > 0) return;
    if (hasBingo(this.config.pattern, state.marked[player.id] ?? [])) return this.hooks.won(player, now);
    state.blockedUntil[player.id] = state.drawn + FALSE_CALL_BALLS;
    this.hooks.changedFor(player, now);
  }

  view(playerId: string, board: BingoCard): Pick<BingoGameView, 'game' | 'card' | 'pattern' | 'called' | 'nextBallAt' | 'marked' | 'blockedFor'> {
    return {
      game: 'bingo',
      card: board.card,
      pattern: this.config.pattern,
      called: this.called(),
      nextBallAt: this.state.nextBallAt,
      marked: this.state.marked[playerId] ?? [],
      blockedFor: this.blockedFor(playerId),
    };
  }

  private called(): number[] {
    return this.state.order.slice(0, this.state.drawn);
  }

  /** Con todas las bolas fuera ya no hay nada que esperar. */
  private blockedFor(playerId: string): number {
    return this.state.drawn >= BALLS ? 0 : Math.max(0, (this.state.blockedUntil[playerId] ?? 0) - this.state.drawn);
  }
}
