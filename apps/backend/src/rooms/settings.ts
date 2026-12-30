/** Tiempos y tolerancias de una sala, en milisegundos. */
export interface RoomSettings {
  readonly countdownMs: number;
  readonly reconnectGraceMs: number;
  readonly lobbyIdleMs: number;
  readonly finishedTtlMs: number;
  readonly raceLimitMs: number;
  readonly fairnessTolerance: number;
  readonly scoreDurationOverrideMs: number | null;
  /** Solo en pruebas: ritmo de las bolas de Bingo. */
  readonly bingoBallOverrideMs?: number | null;
  /** Solo en pruebas: lo que tardan la máquina, los pases y el paso a otra mano en Dominó. */
  readonly dominoPaceOverrideMs?: number | null;
}
