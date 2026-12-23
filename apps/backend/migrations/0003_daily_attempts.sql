-- Reto diario: un intento oficial por persona, juego y día (UTC). El servidor pone el inicio, el final y los puntos.
-- Reversible con `DROP TABLE daily_attempts`.
CREATE TABLE daily_attempts (
  game TEXT NOT NULL,
  day TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  elapsed_ms INTEGER,
  score INTEGER,
  -- Versión de las reglas de puntuación con que se calculó.
  rules_version INTEGER NOT NULL,
  PRIMARY KEY (game, day, player_id)
);
CREATE INDEX idx_daily_attempts_ranking ON daily_attempts(game, day, score DESC, elapsed_ms);
