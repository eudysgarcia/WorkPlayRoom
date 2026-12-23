/** Tiempos y tolerancias de una sala, en milisegundos. */
export interface RoomSettings {
  readonly countdownMs: number;
  readonly reconnectGraceMs: number;
  readonly lobbyIdleMs: number;
  readonly finishedTtlMs: number;
  readonly raceLimitMs: number;
  readonly fairnessTolerance: number;
  readonly scoreDurationOverrideMs: number | null;
}
