import type { ClientPayload, SheetAnswer, StopPhase, StopSheet, TermineGameView, TermineRoomConfig } from '@sopa/shared';
import { TERMINE_COUNT, TERMINE_UNTIMED_LIMIT_SEC } from '@sopa/shared';
import { drawLetters, normalizeStopAnswer } from '@sopa/stop-game-engine';
import type { StopPoints } from '@sopa/stop-game-engine';
import type { PlayerState, StopState } from './state';

export const LETTER_MS = 3000;
/** Largo a propósito: puntuar es conversar. Lo normal es que acabe antes, cuando todos están listos. */
export const REVIEW_MS = 300_000;
export const SCORES_MS = 25_000;
/** Las pantallas envían su hoja al llegar a cero; se espera un instante a que lleguen. */
export const SYNC_MARGIN_MS = 1000;

interface Hooks {
  /** Solo en pruebas: acorta la escritura. */
  writingMs?: number | null;
  /** Cambió algo que todos deben ver. */
  changed: (now: number) => void;
  scored: () => void;
  finish: (now: number) => void;
}

const NO_HOOKS: Hooks = { changed: () => undefined, scored: () => undefined, finish: () => undefined };
const writingSec = ({ durationSec }: TermineRoomConfig): number => durationSec || TERMINE_UNTIMED_LIMIT_SEC;
const graceSec = (config: TermineRoomConfig): number => (config.durationSec === 0 ? TERMINE_COUNT : config.graceSec);
const isWriting = (phase: StopPhase): boolean => phase === 'writing' || phase === 'closing';

export function newStopState({ categories, excluded, rounds }: TermineRoomConfig, seed: string): StopState {
  return {
    letters: drawLetters(categories, excluded, rounds, seed),
    round: 0, phase: 'letter', phaseEndsAt: 0, answers: {}, done: [], ready: [], stoppedBy: null, marks: {}, scored: null,
  };
}

/**
 * Rondas de Termine: letra → escribir → cierre → revisión → puntos. Trabaja sobre el estado de la sala, sin guardar
 * nada propio, y solo avanza por el reloj del servidor o por acciones que él mismo valida.
 */
export class StopMatch {
  constructor(
    private readonly config: TermineRoomConfig,
    private readonly state: StopState,
    private readonly players: readonly PlayerState[],
    private readonly hooks: Hooks = NO_HOOKS,
  ) {}

  /** Tope de toda la partida, por si algo impidiera avanzar. */
  static maxDuration(config: TermineRoomConfig): number {
    return (config.rounds + 1) * (LETTER_MS + (writingSec(config) + graceSec(config)) * 1000 + REVIEW_MS + SCORES_MS + 60_000);
  }

  get deadline(): number {
    return this.state.phaseEndsAt + (isWriting(this.state.phase) ? SYNC_MARGIN_MS : 0);
  }

  begin(now: number): void {
    this.startRound(0, now);
  }

  tick(now: number): void {
    if (now >= this.deadline) this.advance(now);
  }

  // ── Acciones ────────────────────────────────────────────────────────────────

  /** Guarda el borrador. Lo que llega tarde, de otra ronda o tras cerrar la hoja se descarta sin más. */
  write(playerId: string, { round, answers }: ClientPayload<'stop:answers'>): void {
    if (this.canWrite(playerId, round)) this.save(playerId, answers);
  }

  /**
   * «¡Terminé!»: exige la hoja completa, y la primera persona pone en marcha el cierre para las demás.
   * Con `pass` se cierra la hoja propia con huecos, sin meter prisa a nadie.
   */
  done(playerId: string, { round, answers, pass = false }: ClientPayload<'stop:done'>, now: number): void {
    const { state } = this;
    if (!this.canWrite(playerId, round)) return;
    this.save(playerId, answers);
    if (!pass && !state.answers[playerId]?.every((a) => normalizeStopAnswer(a) !== '')) return;
    state.done.push(playerId);
    if (state.phase === 'writing' && !pass) {
      state.phase = 'closing';
      state.stoppedBy = playerId;
      state.phaseEndsAt = Math.min(state.phaseEndsAt, now + graceSec(this.config) * 1000);
    }
    if (this.everyone(state.done)) this.advance(now);
    else this.hooks.changed(now);
  }

  /**
   * Puntúa una respuesta, propia o ajena. Los puntos son uno solo para toda la sala: cualquiera los cambia,
   * todos ven quién fue, y cada cambio obliga a que todos vuelvan a dar el visto bueno.
   */
  mark(playerId: string, { round, playerId: owner, category, points }: ClientPayload<'stop:mark'>, now: number): void {
    const { state } = this;
    if (state.phase !== 'review' || round !== state.round + 1 || !this.isActive(playerId) || !this.isActive(owner)) return;
    if (!this.answer(owner, category)) return;
    const key = `${owner}:${category}`;
    if (state.marks[key]?.points === points) return;
    state.marks[key] = { points, by: playerId };
    state.ready = [];
    this.hooks.changed(now);
  }

  next(playerId: string, { round, phase }: ClientPayload<'stop:next'>, now: number): void {
    const { state } = this;
    if (phase === 'review' && this.pending() > 0) return;
    if (phase !== state.phase || round !== state.round + 1 || !this.isActive(playerId) || state.ready.includes(playerId)) return;
    state.ready.push(playerId);
    if (this.everyone(state.ready)) this.advance(now);
    else this.hooks.changed(now);
  }

  /** Alguien se fue o perdió la conexión: quizá ya no hay a quién esperar. */
  presenceChanged(now: number): void {
    const { state } = this;
    if (state.phase === 'letter') return;
    if (state.phase === 'review' && this.pending() > 0) return;
    if (this.everyone(isWriting(state.phase) ? state.done : state.ready)) this.advance(now);
  }

  // ── Fases ───────────────────────────────────────────────────────────────────

  private startRound(round: number, now: number): void {
    Object.assign(this.state, {
      round, answers: {}, done: [], ready: [], stoppedBy: null, marks: {}, scored: null, phase: 'letter', phaseEndsAt: now + LETTER_MS,
    } satisfies Partial<StopState>);
  }

  private advance(now: number): void {
    const { state } = this;
    switch (state.phase) {
      case 'letter':
        state.phase = 'writing';
        state.phaseEndsAt = now + (this.hooks.writingMs ?? writingSec(this.config) * 1000);
        break;
      case 'writing':
      case 'closing': {
        // Con todas las hojas en blanco no hay nada que puntuar.
        if (this.pending() > 0) this.enter('review', now + REVIEW_MS);
        else this.score(now);
        break;
      }
      case 'review':
        this.score(now);
        break;
      case 'scores':
        if (state.round + 1 >= this.config.rounds) return this.hooks.finish(now);
        this.startRound(state.round + 1, now);
        break;
    }
    this.hooks.changed(now);
  }

  private enter(phase: StopPhase, phaseEndsAt: number): void {
    Object.assign(this.state, { phase, phaseEndsAt, ready: [] } satisfies Partial<StopState>);
  }

  private score(now: number): void {
    const { state, config } = this;
    const players = this.active();
    for (const player of players) {
      config.categories.forEach((_, i) => {
        const points = this.points(player.id, i) ?? 0;
        player.score += points;
        if (points > 0) player.valid++;
      });
    }
    state.scored = players.map((p) => p.id);
    this.enter('scores', now + SCORES_MS);
    this.hooks.scored();
  }

  // ── Vista ───────────────────────────────────────────────────────────────────

  view(playerId: string): Omit<TermineGameView, 'gameId' | 'mode' | 'startedAt' | 'endsAt' | 'score' | 'finishedElapsedMs'> {
    const { state, config } = this;
    const isClosed = state.phase === 'review' || state.phase === 'scores';
    return {
      game: 'termine',
      round: state.round + 1,
      rounds: config.rounds,
      phase: state.phase,
      letter: state.letters[state.round] ?? '',
      phaseEndsAt: state.phaseEndsAt,
      categories: config.categories,
      answers: state.answers[playerId] ?? config.categories.map(() => ''),
      stoppedBy: state.stoppedBy,
      done: state.done,
      ready: state.ready,
      sheets: isClosed ? this.players.filter((p) => state.scored ? state.scored.includes(p.id) : p.status === 'active').map((p) => this.sheet(p)) : null,
    };
  }

  private sheet(player: PlayerState): StopSheet {
    return {
      playerId: player.id,
      nickname: player.nickname,
      avatar: player.avatar,
      answers: this.config.categories.map((_, i): SheetAnswer => ({
        text: this.answer(player.id, i),
        // Lo que nadie llegó a puntuar se queda en 0 al cerrar la ronda.
        points: this.points(player.id, i) ?? (this.state.scored ? 0 : null),
        markedBy: this.state.marks[`${player.id}:${i}`]?.by ?? null,
      })),
    };
  }

  // ── Consultas ───────────────────────────────────────────────────────────────

  /** Vacía si no hay nada escrito, o solo signos. */
  private answer(playerId: string, index: number): string {
    const text = this.state.answers[playerId]?.[index] ?? '';
    return normalizeStopAnswer(text) ? text : '';
  }

  private points(playerId: string, index: number): StopPoints | null {
    return this.answer(playerId, index) ? (this.state.marks[`${playerId}:${index}`]?.points ?? null) : 0;
  }

  /** Respuestas que aún no tienen puntos. */
  private pending(): number {
    return this.active().reduce((sum, p) => sum + this.config.categories.filter((_, i) => this.points(p.id, i) === null).length, 0);
  }

  private save(playerId: string, answers: readonly string[]): void {
    this.state.answers[playerId] = this.config.categories.map((_, i) => answers[i] ?? '');
  }

  private canWrite(playerId: string, round: number): boolean {
    const { state } = this;
    return isWriting(state.phase) && round === state.round + 1 && this.isActive(playerId) && !state.done.includes(playerId);
  }

  private active(): PlayerState[] {
    return this.players.filter((p) => p.status === 'active');
  }

  private isActive(playerId: string): boolean {
    return this.active().some((p) => p.id === playerId);
  }

  /** Todas las personas conectadas. Con nadie conectado manda el reloj. */
  private everyone(ids: readonly string[]): boolean {
    const present = this.active().filter((p) => p.connected);
    return present.length > 0 && present.every((p) => ids.includes(p.id));
  }
}
