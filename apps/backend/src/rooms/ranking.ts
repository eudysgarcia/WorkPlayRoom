import type { GameMode, ResultRow } from '@sopa/shared';
import { progressOf } from './state';
import type { PlayerState } from './state';

/** Dominó: el puesto se cuenta con toda la mesa, también con la máquina. Perder contra ella no es quedar en primer lugar. */
export const rankTable = (rows: readonly ResultRow[], points: readonly number[]): ResultRow[] =>
  rows.map((r) => ({ ...r, position: r.abandoned ? points.length : 1 + points.filter((p) => p > r.score).length }));

/**
 * Clasificación final.
 *  - Carrera: primero quien completa, por tiempo; después, por aciertos y rapidez.
 *  - Puntuación: por puntos y, a igualdad, por quien los alcanzó antes.
 *  - En carrera, quien agota sus errores queda detrás de quien sigue en pie.
 *  - Quien abandona queda detrás de los demás.
 * Si persiste la igualdad, comparten posición (1, 1, 3…).
 */
export function rankPlayers(
  players: readonly PlayerState[],
  mode: GameMode,
  total: number,
  gameMs: number,
): ResultRow[] {
  const sortKey = (p: PlayerState): number[] => {
    const abandoned = p.status === 'abandoned' ? 1 : 0;
    if (mode === 'score') return [abandoned, -p.score, p.lastFoundMs];
    const out = p.status === 'out' ? 1 : 0;
    const finished = p.finishedMs !== null;
    return [abandoned, out, finished ? 0 : 1, finished ? 0 : -progressOf(p), p.finishedMs ?? p.lastFoundMs];
  };
  const compare = (a: number[], b: number[]): number => {
    for (let i = 0; i < a.length; i++) {
      const diff = (a[i] ?? 0) - (b[i] ?? 0);
      if (diff !== 0) return diff;
    }
    return 0;
  };
  const sorted = players.map((p) => ({ p, key: sortKey(p) })).sort((a, b) => compare(a.key, b.key));

  const rows: ResultRow[] = [];
  sorted.forEach(({ p, key }, index) => {
    const previous = sorted[index - 1];
    const tied = previous !== undefined && compare(previous.key, key) === 0;
    rows.push({
      playerId: p.id,
      nickname: p.nickname,
      avatar: p.avatar,
      position: tied ? (rows[index - 1]?.position ?? index + 1) : index + 1,
      score: p.score,
      found: progressOf(p),
      total,
      elapsedMs: mode === 'race' ? (p.finishedMs ?? gameMs) : p.lastFoundMs,
      completed: p.finishedMs !== null,
      abandoned: p.status === 'abandoned',
      out: p.status === 'out',
    });
  });
  return rows;
}
