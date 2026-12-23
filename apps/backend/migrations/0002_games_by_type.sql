-- WorkPlayRoom tiene varios juegos. Todo lo anterior a esta migración es Sopa Boba.
ALTER TABLE games ADD COLUMN game TEXT NOT NULL DEFAULT 'sopa-boba';
-- Suquika: agotó sus oportunidades de error. En carrera nunca cuenta como victoria.
ALTER TABLE game_results ADD COLUMN out INTEGER NOT NULL DEFAULT 0;
