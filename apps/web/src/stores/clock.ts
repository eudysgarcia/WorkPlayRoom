import { useEffect } from 'react';

export const COUNTDOWN_MS = 3000;

export interface PlayClock {
  /** Con límite, el reloj sale en `startsAt` y no se detiene. Sin límite, solo corre con la partida abierta. */
  limitMs: number | null;
  startsAt: number;
  playedMs: number;
  resumedAt: number | null;
}

export function newClock(limitMs: number | null, now = Date.now()): PlayClock {
  return { limitMs, startsAt: limitMs === null ? now : now + COUNTDOWN_MS, playedMs: 0, resumedAt: now };
}

export function elapsedOf(clock: PlayClock, now: number): number {
  if (clock.limitMs !== null) return Math.min(clock.limitMs, Math.max(0, now - clock.startsAt));
  return clock.playedMs + (clock.resumedAt === null ? 0 : Math.max(0, now - clock.resumedAt));
}

export const hasStarted = (clock: PlayClock): boolean => clock.limitMs === null || Date.now() >= clock.startsAt;

export function resumed<T extends PlayClock>(clock: T): T {
  return clock.resumedAt === null ? { ...clock, resumedAt: Date.now() } : clock;
}

export function paused<T extends PlayClock>(clock: T): T {
  return clock.resumedAt === null ? clock : { ...clock, playedMs: elapsedOf({ ...clock, limitMs: null }, Date.now()), resumedAt: null };
}

/** El reloj sin límite solo corre con la partida a la vista; con límite, avisa al agotarse. */
export function usePlayClock(clock: PlayClock | null, { resume, pause, expire }: { resume: () => void; pause: () => void; expire: () => void }): void {
  useEffect(() => {
    const onVisibility = (): void => (document.hidden ? pause() : resume());
    resume();
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('pagehide', pause);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('pagehide', pause);
      pause();
    };
  }, [pause, resume]);
  const deadline = clock?.limitMs == null ? null : clock.startsAt + clock.limitMs;
  useEffect(() => {
    if (deadline === null) return;
    const timer = setTimeout(expire, Math.max(0, deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [deadline, expire]);
}
