CREATE TABLE players (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL,
  avatar INTEGER NOT NULL,
  -- SHA-256 de la credencial: el valor original solo lo tiene el navegador del jugador.
  token_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE games (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('race', 'score')),
  difficulty TEXT NOT NULL,
  theme TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('completed', 'time', 'abandoned')),
  players INTEGER NOT NULL,
  words_total INTEGER NOT NULL,
  -- Diferencia relativa de dificultad entre los tableros de la partida.
  fairness_spread REAL NOT NULL,
  generator_version INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  finished_at INTEGER NOT NULL
);

CREATE TABLE game_results (
  id TEXT PRIMARY KEY,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  elapsed_ms INTEGER NOT NULL,
  words_found INTEGER NOT NULL,
  position INTEGER NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  abandoned INTEGER NOT NULL DEFAULT 0,
  board_seed TEXT NOT NULL,
  board_difficulty REAL NOT NULL,
  finished_at INTEGER NOT NULL,
  UNIQUE (game_id, player_id)
);
CREATE INDEX idx_game_results_player ON game_results(player_id, finished_at DESC);

-- Preparadas para la clasificación diaria en línea (fase posterior).
CREATE TABLE daily_challenges (
  id TEXT PRIMARY KEY,
  challenge_date TEXT NOT NULL UNIQUE,
  configuration TEXT NOT NULL
);

CREATE TABLE daily_results (
  id TEXT PRIMARY KEY,
  challenge_id TEXT NOT NULL REFERENCES daily_challenges(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  elapsed_ms INTEGER NOT NULL,
  UNIQUE (challenge_id, player_id)
);
CREATE INDEX idx_daily_results_ranking ON daily_results(challenge_id, score DESC, elapsed_ms);
