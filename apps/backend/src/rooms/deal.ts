import { createCard, patternSize } from '@sopa/bingo-engine';
import { generateCrossword } from '@sopa/crossword-engine/bank';
import { generateFairBoards, pickWords } from '@sopa/engine';
import type { Word } from '@sopa/engine';
import { tileCount } from '@sopa/fifteen-engine';
import { levelsFor } from '@sopa/shared';
import type { RoomConfig } from '@sopa/shared';
import { generateSudoku } from '@sopa/sudoku-engine';
import type { GameBoard } from './state';

interface Deal {
  boards: readonly GameBoard[];
  words: Word[];
  total: number;
  spread: number;
  usedFallback: boolean;
}

/** Reparte un tablero por persona, todos equivalentes. Añadir un juego empieza aquí. */
export function dealBoards(
  config: RoomConfig,
  options: { seed: string; count: number; tolerance: number; previousWords: readonly Word[]; seenClues: readonly string[] },
): Deal {
  const { seed, count, tolerance, previousWords, seenClues } = options;
  if (config.game === 'suquika') {
    // Todos juegan exactamente el mismo sudoku; cada quien, en su propia copia.
    const board = generateSudoku(config.difficulty, seed);
    return { boards: Array.from({ length: count }, () => board), words: [], total: board.rating.empty, spread: 0, usedFallback: false };
  }
  if (config.game === 'cruzao') {
    const board = generateCrossword(config.difficulty, config.theme, seed, seenClues);
    return { boards: Array.from({ length: count }, () => board), words: [], total: board.entries.length, spread: 0, usedFallback: false };
  }
  if (config.game === 'bingo') {
    return { boards: Array.from({ length: count }, (_, i) => createCard(`${seed}|${i}`)), words: [], total: patternSize(config.pattern), spread: 0, usedFallback: false };
  }
  // En Quince el tablero cambia con cada jugada: va en el estado de la partida.
  if (config.game === 'quince') return { boards: [], words: [], total: tileCount(config.size), spread: 0, usedFallback: false };
  // En Dominó, las fichas se reparten mano a mano y van en el estado de la partida.
  if (config.game === 'domino') return { boards: [], words: [], total: config.goal, spread: 0, usedFallback: false };
  // Termine no tiene tablero: las letras se sortean aparte.
  if (config.game === 'termine') return { boards: [], words: [], total: config.rounds * config.categories.length, spread: 0, usedFallback: false };
  const levels = levelsFor(config.difficulty);
  const words = pickWords({
    theme: config.theme,
    count: config.wordCount,
    size: config.size,
    seed,
    avoid: previousWords.map((w) => w.letters),
    ...(levels && { levels }),
  });
  const fair = generateFairBoards({ size: config.size, words, directions: config.directions }, { seed, count, tolerance });
  return { boards: fair.boards, words, total: words.length, spread: fair.spread, usedFallback: fair.usedFallback };
}
