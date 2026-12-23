import { CATEGORIES, createRng, generateBoard, pickWords } from '@sopa/engine';
import type { Board, Word } from '@sopa/engine';
import { DIFFICULTY_PRESETS, levelsFor } from '@sopa/shared';
import type { PuzzleConfig } from '@sopa/shared';

export interface Puzzle {
  words: Word[];
  board: Board;
}

/** Determinista: la partida guardada solo necesita la semilla para reconstruir el tablero. */
export function buildPuzzle(config: PuzzleConfig, seed: string, round: number): Puzzle {
  const levels = levelsFor(config.difficulty);
  let words: Word[] = [];
  for (let r = 0; r <= round; r++) {
    words = pickWords({
      theme: config.theme,
      count: config.wordCount,
      size: config.size,
      seed: `${seed}:${r}`,
      avoid: words.map((w) => w.letters),
      ...(levels && { levels }),
    });
  }
  const board = generateBoard({ size: config.size, words, directions: config.directions }, { seed: `${seed}:${round}` });
  return { words, board };
}

export function dailyConfig(date: string): PuzzleConfig {
  const { size, wordCount, directions } = DIFFICULTY_PRESETS.media;
  const theme = CATEGORIES[createRng(`tema:${date}`).int(CATEGORIES.length)]?.id ?? 'todas';
  return { difficulty: 'media', theme, size, wordCount, directions: [...directions] };
}
