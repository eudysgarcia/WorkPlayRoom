import { measureDifficulty } from './difficulty';
import { DIRECTION_VECTORS, lineCells } from './directions';
import { createRng } from './rng';
import type { Rng } from './rng';
import { EngineError } from './types';
import type { Board, BoardConfig, Cell, Direction, Placement, Word } from './types';
import { areAmbiguous, boardProblems, findOccurrences } from './validate';

/** Súbela con cualquier cambio que altere el tablero producido por una misma semilla. */
export const GENERATOR_VERSION = 1;

export const MIN_BOARD_SIZE = 8;
export const MAX_BOARD_SIZE = 15;
export const MIN_WORD_LENGTH = 3;

const MAX_ATTEMPTS = 80;
const MAX_FILL_FIXES = 300;

/** Letras de relleno con frecuencia parecida a la del español, sin las que delatan el relleno. */
const FILLER = 'EEEEEEAAAAAAOOOOOSSSSRRRRNNNNIIIIDDDLLLCCCTTTUUUMMMPPPBBGGVVYQHHFFZJÑX';

/** El relleno no debe formar estas palabras por casualidad. */
const UNWANTED = ['PUTA', 'PUTO', 'CULO', 'MIERDA', 'COÑO', 'PENE', 'TETA', 'PEDO', 'CACA', 'SEXO', 'NAZI', 'VERGA', 'POLLA', 'JODER', 'CABRON', 'MARICA', 'IDIOTA'];

type Grid = (string | null)[][];

export interface GenerateOptions {
  readonly seed: string;
  /** Orientaciones a repartir entre las palabras (una por palabra), para igualar tableros. */
  readonly directionPlan?: readonly Direction[];
}

export function assertValidConfig({ size, words, directions }: BoardConfig): void {
  const fail = (message: string): never => {
    throw new EngineError('INVALID_CONFIG', message);
  };
  if (!Number.isInteger(size) || size < MIN_BOARD_SIZE || size > MAX_BOARD_SIZE) {
    fail(`El tamaño debe estar entre ${MIN_BOARD_SIZE} y ${MAX_BOARD_SIZE}`);
  }
  if (words.length === 0) fail('Hace falta al menos una palabra');
  if (directions.length === 0) fail('Hace falta al menos una dirección');
  words.forEach((word, i) => {
    if (!/^[A-ZÑ]+$/.test(word.letters)) fail(`"${word.display}" no está normalizada`);
    if (word.letters.length < MIN_WORD_LENGTH) fail(`"${word.display}" es demasiado corta`);
    if (word.letters.length > size) fail(`"${word.display}" no cabe en el tablero`);
    for (const other of words.slice(i + 1)) {
      if (areAmbiguous(word.letters, other.letters)) {
        fail(`"${word.display}" y "${other.display}" se confunden entre sí`);
      }
    }
  });
}

function chooseStart(grid: Grid, letters: string, direction: Direction, rng: Rng): Cell | null {
  const size = grid.length;
  const [dr, dc] = DIRECTION_VECTORS[direction];
  const last = letters.length - 1;
  let best: Cell | null = null;
  let bestScore = -1;
  for (let row = 0; row < size; row++) {
    const endRow = row + dr * last;
    if (endRow < 0 || endRow >= size) continue;
    for (let col = 0; col < size; col++) {
      const endCol = col + dc * last;
      if (endCol < 0 || endCol >= size) continue;
      let shared = 0;
      let fits = true;
      for (let i = 0; i <= last && fits; i++) {
        const current = grid[row + dr * i]?.[col + dc * i];
        if (current == null) continue;
        if (current === letters[i]) shared++;
        else fits = false;
      }
      // Una palabra totalmente apoyada en otras no aporta letras propias.
      if (!fits || shared === letters.length) continue;
      const score = rng.next() + Math.min(shared, 2) * 0.12;
      if (score > bestScore) {
        bestScore = score;
        best = { row, col };
      }
    }
  }
  return best;
}

function tryPlaceAll(config: BoardConfig, plan: readonly Direction[] | undefined, rng: Rng) {
  const { size, words, directions } = config;
  const grid: Grid = Array.from({ length: size }, () => Array<string | null>(size).fill(null));
  const placements = new Map<Word, Placement>();
  const planned = plan ? rng.shuffle(plan) : null;
  const ordered = rng.shuffle(words).sort((a, b) => b.letters.length - a.letters.length);

  for (const [index, word] of ordered.entries()) {
    const assigned = planned?.[index];
    const candidates = assigned ? [assigned] : rng.shuffle(directions);
    let placed = false;
    for (const direction of candidates) {
      const start = chooseStart(grid, word.letters, direction, rng);
      if (!start) continue;
      const cells = lineCells(start, direction, word.letters.length);
      cells.forEach((cell, i) => {
        const row = grid[cell.row];
        if (row) row[cell.col] = word.letters[i] ?? null;
      });
      placements.set(word, { word, start, end: cells.at(-1) ?? start, direction });
      placed = true;
      break;
    }
    if (!placed) return null;
  }
  // Orden estable: el mismo de la lista de palabras.
  return { grid, placements: words.flatMap((w) => placements.get(w) ?? []) };
}

/** Rellena los huecos evitando palabras repetidas o inapropiadas. `null` si no lo consigue. */
function fillGrid(grid: Grid, placements: readonly Placement[], rng: Rng): string[] | null {
  const letter = (): string => FILLER[rng.int(FILLER.length)] ?? 'E';
  const isFiller = grid.map((row) => row.map((cell) => cell === null));
  const full = grid.map((row) => row.map((cell) => cell ?? letter()));

  for (let fix = 0; fix < MAX_FILL_FIXES; fix++) {
    const rows = full.map((row) => row.join(''));
    const offending: Cell[] = [];
    const inspect = (letters: string, expected?: Placement): void => {
      for (const { start, direction } of findOccurrences(rows, letters)) {
        const cells = lineCells(start, direction, letters.length);
        const isExpected =
          expected !== undefined &&
          cells.some((c) => c.row === expected.start.row && c.col === expected.start.col) &&
          cells.some((c) => c.row === expected.end.row && c.col === expected.end.col);
        if (isExpected) continue;
        const replaceable = cells.filter((c) => isFiller[c.row]?.[c.col]);
        const target = replaceable[rng.int(replaceable.length)];
        if (target) offending.push(target);
      }
    };
    for (const p of placements) inspect(p.word.letters, p);
    for (const word of UNWANTED) inspect(word);
    if (offending.length === 0) return rows;
    for (const cell of offending) {
      const row = full[cell.row];
      if (row) row[cell.col] = letter();
    }
  }
  return null;
}

/** Genera un tablero válido. La misma semilla, configuración y versión dan siempre el mismo resultado. */
export function generateBoard(config: BoardConfig, options: GenerateOptions): Board {
  assertValidConfig(config);
  const { directionPlan, seed } = options;
  if (directionPlan && directionPlan.length !== config.words.length) {
    throw new EngineError('INVALID_CONFIG', 'El plan de direcciones no coincide con las palabras');
  }
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const rng = createRng(`v${GENERATOR_VERSION}|${seed}|${attempt}`);
    const placed = tryPlaceAll(config, directionPlan, rng);
    if (!placed) continue;
    const rows = fillGrid(placed.grid, placed.placements, rng);
    if (!rows) continue;
    const board = { size: config.size, rows, placements: placed.placements };
    if (boardProblems(board, config.directions).length > 0) continue;
    return {
      ...board,
      seed,
      generatorVersion: GENERATOR_VERSION,
      difficulty: measureDifficulty(rows, placed.placements),
    };
  }
  throw new EngineError(
    'GENERATION_FAILED',
    'No se pudo armar un tablero con esta configuración. Prueba con menos palabras o un tablero mayor.',
  );
}

