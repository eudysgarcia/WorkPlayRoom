import { createRng } from '@sopa/engine/rng';
import type { Rng } from '@sopa/engine/rng';
import { BANK } from './bank';
import { digitsOf, loadWork, placeDigit } from './candidates';
import type { Work } from './candidates';
import { SUDOKU_CELLS } from './constants';
import { fitsLevel, LEVEL_RULES, rateSudoku } from './difficulty';
import { solveByLogic } from './solver';
import { SudokuError } from './types';
import type { SudokuBoard, SudokuLevel } from './types';

const MAX_ATTEMPTS = 400;

/** Cambia cifras, filas, columnas y orientación. La lógica no varía: el resultado cuesta exactamente lo mismo. */
function shuffleGrid(grid: string, rng: Rng): string {
  const digits = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const lines = (): number[] => rng.shuffle([0, 1, 2]).flatMap((band) => rng.shuffle([0, 1, 2]).map((i) => band * 3 + i));
  const [rows, cols, turned] = [lines(), lines(), rng.int(2) === 1];
  return Array.from({ length: SUDOKU_CELLS }, (_, c) => {
    const [row, col] = [rows[Math.floor(c / 9)] ?? 0, cols[c % 9] ?? 0];
    const digit = Number(grid[turned ? col * 9 + row : row * 9 + col]);
    return digit === 0 ? 0 : digits[digit - 1];
  }).join('');
}

/** Cuadrícula completa al azar: retroceso por la casilla con menos opciones. */
function randomSolution(rng: Rng): string {
  const fill = (work: Work): string | null => {
    if (work.left === 0) return work.grid.join('');
    let best = -1;
    let options: number[] = [];
    for (let c = 0; c < SUDOKU_CELLS; c++) {
      if (work.grid[c] !== 0) continue;
      const free = digitsOf(work.candidates[c] ?? 0);
      if (best === -1 || free.length < options.length) [best, options] = [c, free];
      if (free.length < 2) break;
    }
    for (const digit of rng.shuffle(options)) {
      const next: Work = { candidates: work.candidates.slice(), grid: work.grid.slice(), left: work.left };
      placeDigit(next, best, digit);
      const done = fill(next);
      if (done) return done;
    }
    return null;
  };
  const firstRow = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).join('');
  return fill(loadWork(firstRow.padEnd(SUDOKU_CELLS, '0'))) ?? '';
}

/** Crea uno desde cero. En los niveles altos puede tardar segundos: para jugar se usa `generateSudoku`. */
export function composeSudoku(level: SudokuLevel, seed: string): SudokuBoard {
  const { clues: goal, tier } = LEVEL_RULES[level];
  const rng = createRng(`suquika|${level}|${seed}`);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const solution = randomSolution(rng);
    const cells = [...solution];
    let clues = SUDOKU_CELLS;
    for (const cell of rng.shuffle(cells.map((_, i) => i))) {
      if (clues === goal) break;
      cells[cell] = '0';
      if (solveByLogic(cells.join(''), tier).solution) clues--;
      else cells[cell] = solution[cell] ?? '0';
    }
    const puzzle = cells.join('');
    const rating = rateSudoku(puzzle);
    if (rating && fitsLevel(rating, level)) return { puzzle, solution, level, seed, rating };
  }
  throw new SudokuError('No se pudo armar el sudoku. Inténtalo otra vez.');
}

/** Determinista por semilla. Siempre tiene una sola solución y se resuelve razonando. */
export function generateSudoku(level: SudokuLevel, seed: string): SudokuBoard {
  if (level !== 'experto' && level !== 'extremo') return composeSudoku(level, seed);
  // Los más difíciles salen de un banco y se barajan: cada uno tiene billones de versiones.
  const rng = createRng(`suquika|banco|${level}|${seed}`);
  const puzzle = shuffleGrid(BANK[level][rng.int(BANK[level].length)] ?? '', rng);
  const { solution } = solveByLogic(puzzle);
  const rating = rateSudoku(puzzle);
  if (!solution || !rating) throw new SudokuError('No se pudo armar el sudoku. Inténtalo otra vez.');
  return { puzzle, solution, level, seed, rating };
}
