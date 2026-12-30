import { CROSSWORD_SCORING_VERSION, normalizeAnswer, publicView, scoreCrossword } from '@sopa/crossword-engine';
import { dailyDay, dailyStop } from '@sopa/shared';
import type { DailyAttempt, DailyChallenge, DailyGame, DailyRanking, DailyStart, DailySubmit } from '@sopa/shared';
import { countAnswers, STOP_SCORING_VERSION } from '@sopa/stop-game-engine';
import { dailyCrossword } from './daily-crossword';

const TOP = 20;
/** Lo que puede tardar en llegar la hoja enviada justo al acabar el tiempo. */
const NETWORK_MARGIN_MS = 8000;
const RULES: Readonly<Record<DailyGame, number>> = { cruzao: CROSSWORD_SCORING_VERSION, termine: STOP_SCORING_VERSION };

interface AttemptRow {
  started_at: number;
  finished_at: number | null;
  elapsed_ms: number | null;
  score: number | null;
}

const toAttempt = (r: AttemptRow): DailyAttempt => ({
  startedAt: r.started_at, finishedAt: r.finished_at, elapsedMs: r.elapsed_ms, score: r.score,
});

async function readAttempt(db: D1Database, game: DailyGame, day: string, playerId: string): Promise<DailyAttempt | null> {
  const row = await db
    .prepare('SELECT started_at, finished_at, elapsed_ms, score FROM daily_attempts WHERE game = ? AND day = ? AND player_id = ?')
    .bind(game, day, playerId)
    .first<AttemptRow>();
  return row && toAttempt(row);
}

function challengeOf(game: DailyGame, day: string): DailyChallenge {
  return game === 'cruzao' ? { game, puzzle: publicView(dailyCrossword(day)) } : { game, ...dailyStop(day) };
}

/** Empieza el intento oficial, o devuelve el que ya existe: recargar no reinicia el reloj. */
export async function startAttempt(db: D1Database, game: DailyGame, playerId: string, now: number): Promise<DailyStart> {
  const day = dailyDay(now);
  await db
    .prepare('INSERT OR IGNORE INTO daily_attempts (game, day, player_id, started_at, rules_version) VALUES (?, ?, ?, ?, ?)')
    .bind(game, day, playerId, now, RULES[game])
    .run();
  const attempt = await readAttempt(db, game, day, playerId);
  if (!attempt) throw new Error('El intento diario no se guardó');
  return { day, serverNow: now, attempt, challenge: challengeOf(game, day) };
}

function judge(game: DailyGame, day: string, answers: readonly string[], elapsedMs: number): { score: number; elapsedMs: number } | null {
  if (game === 'cruzao') {
    const { entries, level } = dailyCrossword(day);
    if (!entries.every((e, i) => normalizeAnswer(answers[i] ?? '') === e.answer)) return null;
    const letters = entries.reduce((sum, e) => sum + e.length, 0);
    return { score: scoreCrossword({ level, completed: true, letters, elapsedMs, helps: [] }).total, elapsedMs };
  }
  const { categories, letter, durationSec } = dailyStop(day);
  const limitMs = durationSec * 1000;
  // Una hoja tardía no puntúa, pero cierra el intento.
  const inTime = elapsedMs <= limitMs + NETWORK_MARGIN_MS;
  return { score: inTime ? countAnswers(categories, letter, answers).score : 0, elapsedMs: Math.min(elapsedMs, limitMs) };
}

/** `null` si esa persona no había empezado el reto de ese día. Repetir el envío devuelve el resultado ya guardado. */
export async function submitAttempt(
  db: D1Database, game: DailyGame, playerId: string, { day, answers }: { day: string; answers: string[] }, now: number,
): Promise<DailySubmit | null> {
  const attempt = await readAttempt(db, game, day, playerId);
  if (!attempt) return null;
  if (attempt.finishedAt !== null) return { accepted: true, attempt };
  const result = judge(game, day, answers, now - attempt.startedAt);
  if (!result) return { accepted: false, attempt };
  await db
    .prepare('UPDATE daily_attempts SET finished_at = ?, elapsed_ms = ?, score = ? WHERE game = ? AND day = ? AND player_id = ? AND finished_at IS NULL')
    .bind(now, result.elapsedMs, result.score, game, day, playerId)
    .run();
  return { accepted: true, attempt: (await readAttempt(db, game, day, playerId)) ?? attempt };
}

/** Más puntos primero y, a igualdad, menos tiempo. Los empates exactos comparten posición. */
export async function readRanking(db: D1Database, game: DailyGame, playerId: string | null, now: number): Promise<DailyRanking> {
  const day = dailyDay(now);
  const { results } = await db
    .prepare(
      `SELECT * FROM (
         SELECT a.player_id, p.nickname, p.avatar, a.score, a.elapsed_ms,
                RANK() OVER (ORDER BY a.score DESC, a.elapsed_ms) AS position, COUNT(*) OVER () AS players
         FROM daily_attempts a JOIN players p ON p.id = a.player_id
         WHERE a.game = ? AND a.day = ? AND a.finished_at IS NOT NULL
       ) WHERE position <= ? OR player_id = ? ORDER BY position, nickname LIMIT ?`,
    )
    .bind(game, day, TOP, playerId ?? '', TOP + 1)
    .all<{ player_id: string; nickname: string; avatar: number; score: number; elapsed_ms: number; position: number; players: number }>();
  const mine = playerId ? await readAttempt(db, game, day, playerId) : null;
  return {
    day,
    serverNow: now,
    players: results[0]?.players ?? 0,
    rows: results.map((r) => ({
      position: r.position, nickname: r.nickname, avatar: r.avatar, score: r.score, elapsedMs: r.elapsed_ms, you: r.player_id === playerId,
    })),
    mine: mine && { ...mine, position: results.find((r) => r.player_id === playerId)?.position ?? null },
  };
}
