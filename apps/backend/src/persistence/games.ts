import { GENERATOR_VERSION } from '@sopa/engine';
import type { FinishReason, GameMode, HistoryEntry, MultiplayerStats, ResultRow } from '@sopa/shared';
import type { BoardMap, RoomState } from '../rooms/state';

export interface GameRecord {
  id: string;
  mode: GameMode;
  difficulty: string;
  theme: string;
  reason: FinishReason;
  wordsTotal: number;
  fairnessSpread: number;
  startedAt: number;
  finishedAt: number;
  rows: (ResultRow & { boardSeed: string; boardDifficulty: number })[];
}

export function buildGameRecord(state: RoomState, boards: BoardMap): GameRecord | null {
  const { game, results, config } = state;
  if (!game?.startedAt || !results) return null;
  return {
    id: results.gameId,
    mode: results.mode,
    difficulty: config.difficulty,
    theme: config.theme,
    reason: results.reason,
    wordsTotal: game.words.length,
    fairnessSpread: game.fairnessSpread,
    startedAt: game.startedAt,
    finishedAt: results.finishedAt,
    rows: results.rows.map((row) => ({
      ...row,
      boardSeed: boards[row.playerId]?.seed ?? '',
      boardDifficulty: boards[row.playerId]?.difficulty.total ?? 0,
    })),
  };
}

/** Idempotente: reintentar la misma partida no duplica filas. */
export async function saveGame(db: D1Database, game: GameRecord): Promise<void> {
  const insertGame = db
    .prepare(
      `INSERT OR IGNORE INTO games
        (id, mode, difficulty, theme, status, players, words_total, fairness_spread, generator_version, created_at, finished_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      game.id, game.mode, game.difficulty, game.theme, game.reason, game.rows.length, game.wordsTotal,
      game.fairnessSpread, GENERATOR_VERSION, game.startedAt, game.finishedAt,
    );
  const insertRow = db.prepare(
    `INSERT OR IGNORE INTO game_results
      (id, game_id, player_id, score, elapsed_ms, words_found, position, completed, abandoned, board_seed, board_difficulty, finished_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  await db.batch([
    insertGame,
    ...game.rows.map((r) =>
      insertRow.bind(
        `${game.id}:${r.playerId}`, game.id, r.playerId, r.score, r.elapsedMs, r.found, r.position,
        r.completed ? 1 : 0, r.abandoned ? 1 : 0, r.boardSeed, r.boardDifficulty, game.finishedAt,
      ),
    ),
  ]);
}

interface TotalsRow {
  games: number;
  wins: number | null;
  best_score: number | null;
  best_race: number | null;
}

interface HistoryRow {
  game_id: string;
  mode: GameMode;
  difficulty: string;
  theme: string;
  finished_at: number;
  position: number;
  players: number;
  score: number;
  elapsed_ms: number;
  words_found: number;
  words_total: number;
  abandoned: number;
}

export async function readStats(db: D1Database, playerId: string): Promise<MultiplayerStats> {
  const [totals, history] = await Promise.all([
    db
      .prepare(
        `SELECT COUNT(*) AS games,
                SUM(r.position = 1 AND r.abandoned = 0) AS wins,
                MAX(CASE WHEN g.mode = 'score' THEN r.score END) AS best_score,
                MIN(CASE WHEN g.mode = 'race' AND r.completed = 1 THEN r.elapsed_ms END) AS best_race
         FROM game_results r JOIN games g ON g.id = r.game_id
         WHERE r.player_id = ?`,
      )
      .bind(playerId)
      .first<TotalsRow>(),
    db
      .prepare(
        `SELECT r.game_id, g.mode, g.difficulty, g.theme, r.finished_at, r.position, g.players, r.score,
                r.elapsed_ms, r.words_found, g.words_total, r.abandoned
         FROM game_results r JOIN games g ON g.id = r.game_id
         WHERE r.player_id = ? ORDER BY r.finished_at DESC LIMIT 20`,
      )
      .bind(playerId)
      .all<HistoryRow>(),
  ]);
  const games = totals?.games ?? 0;
  const wins = totals?.wins ?? 0;
  return {
    games,
    wins,
    losses: games - wins,
    bestScore: totals?.best_score ?? null,
    bestRaceMs: totals?.best_race ?? null,
    history: history.results.map(
      (r): HistoryEntry => ({
        gameId: r.game_id,
        mode: r.mode,
        difficulty: r.difficulty,
        theme: r.theme,
        finishedAt: r.finished_at,
        position: r.position,
        players: r.players,
        score: r.score,
        elapsedMs: r.elapsed_ms,
        wordsFound: r.words_found,
        wordsTotal: r.words_total,
        abandoned: r.abandoned === 1,
      }),
    ),
  };
}
