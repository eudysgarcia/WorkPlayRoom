import type { RoomObject } from './rooms/room-object';
import type { RoomSettings } from './rooms/settings';

export interface Env {
  readonly ROOMS: DurableObjectNamespace<RoomObject>;
  readonly DB: D1Database;
  readonly CREATE_LIMITER: RateLimit;
  readonly LOOKUP_LIMITER: RateLimit;
  readonly ALLOWED_ORIGINS: string;
  readonly COUNTDOWN_MS: string;
  readonly RECONNECT_GRACE_MS: string;
  readonly LOBBY_IDLE_MS: string;
  readonly FINISHED_TTL_MS: string;
  readonly RACE_LIMIT_MS: string;
  readonly HEARTBEAT_TIMEOUT_MS: string;
  readonly FAIRNESS_TOLERANCE: string;
  /** Solo para pruebas: acorta las partidas por puntuación. */
  readonly SCORE_DURATION_OVERRIDE_MS?: string;
  readonly BINGO_BALL_OVERRIDE_MS?: string;
  readonly DOMINO_PACE_OVERRIDE_MS?: string;
}

function positive(value: string, name: string): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`Variable ${name} no válida: ${value}`);
  return n;
}

export function readSettings(env: Env): RoomSettings {
  return {
    countdownMs: positive(env.COUNTDOWN_MS, 'COUNTDOWN_MS'),
    reconnectGraceMs: positive(env.RECONNECT_GRACE_MS, 'RECONNECT_GRACE_MS'),
    lobbyIdleMs: positive(env.LOBBY_IDLE_MS, 'LOBBY_IDLE_MS'),
    finishedTtlMs: positive(env.FINISHED_TTL_MS, 'FINISHED_TTL_MS'),
    raceLimitMs: positive(env.RACE_LIMIT_MS, 'RACE_LIMIT_MS'),
    fairnessTolerance: positive(env.FAIRNESS_TOLERANCE, 'FAIRNESS_TOLERANCE'),
    bingoBallOverrideMs: env.BINGO_BALL_OVERRIDE_MS ? positive(env.BINGO_BALL_OVERRIDE_MS, 'BINGO_BALL_OVERRIDE_MS') : null,
    dominoPaceOverrideMs: env.DOMINO_PACE_OVERRIDE_MS ? positive(env.DOMINO_PACE_OVERRIDE_MS, 'DOMINO_PACE_OVERRIDE_MS') : null,
    scoreDurationOverrideMs: env.SCORE_DURATION_OVERRIDE_MS
      ? positive(env.SCORE_DURATION_OVERRIDE_MS, 'SCORE_DURATION_OVERRIDE_MS')
      : null,
  };
}

export function heartbeatTimeout(env: Env): number {
  return positive(env.HEARTBEAT_TIMEOUT_MS, 'HEARTBEAT_TIMEOUT_MS');
}
