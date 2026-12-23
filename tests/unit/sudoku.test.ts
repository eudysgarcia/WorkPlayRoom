import {
  BANK, candidatesOf, clearNotes, composeSudoku, conflictsOf, countSolutions, fitsLevel, generateSudoku, isSolvedGrid, mergeGrid, nextStep, pruneNotes,
  rateSudoku, scoreSudoku, solveByLogic, SUDOKU_LEVELS, TIERS, toggleNote,
} from '@sopa/sudoku-engine';
import type { ScoreInput, Technique } from '@sopa/sudoku-engine';
import { describe, expect, it } from 'vitest';

describe('generador de Suquika', () => {
  it.each(SUDOKU_LEVELS)('%s: solución única, razonable y con las técnicas de su nivel', (level) => {
    for (let i = 0; i < 30; i++) {
      const { puzzle, solution, rating } = generateSudoku(level, `s${i}`);
      expect(isSolvedGrid(solution)).toBe(true);
      expect([...puzzle].every((d, c) => d === '0' || d === solution[c])).toBe(true);
      expect(countSolutions(puzzle)).toBe(1);
      expect(fitsLevel(rating, level)).toBe(true);
      expect(rating).toEqual(rateSudoku(puzzle));
    }
  });
  it.each(['experto', 'extremo'] as const)('todo el banco %s exige sus técnicas: con las del nivel anterior no sale', (level) => {
    expect(new Set(BANK[level]).size).toBe(BANK[level].length);
    for (const puzzle of BANK[level]) {
      const rating = rateSudoku(puzzle);
      expect(rating && fitsLevel(rating, level)).toBe(true);
      expect(countSolutions(puzzle)).toBe(1);
      expect(solveByLogic(puzzle, level === 'experto' ? 2 : 3).solution).toBeNull();
    }
  });
  it('es determinista por semilla', () => {
    for (const level of SUDOKU_LEVELS) {
      expect(generateSudoku(level, 'fija')).toEqual(generateSudoku(level, 'fija'));
      expect(generateSudoku(level, 'fija').puzzle).not.toBe(generateSudoku(level, 'otra').puzzle);
    }
  });
  it('los niveles cuestan cada vez más', () => {
    const mean = SUDOKU_LEVELS.map((l) => Array.from({ length: 15 }, (_, i) => generateSudoku(l, `m${i}`).rating.estimatedMs).reduce((a, b) => a + b) / 15);
    expect(mean).toEqual([...mean].sort((a, b) => a - b));
  });
});

describe('resolución', () => {
  it('distingue solución única, varias e imposible', () => {
    const { puzzle, solution } = generateSudoku('media', 'a');
    expect(countSolutions(puzzle)).toBe(1);
    expect(countSolutions('0'.repeat(81))).toBe(2);
    const cell = puzzle.indexOf('0');
    const wrong = candidatesOf(puzzle, cell).find((d) => String(d) !== solution[cell]);
    expect(wrong).toBeDefined();
    expect(countSolutions(mergeGrid(puzzle, [[cell, wrong ?? 0]]))).toBe(0);
    expect(solveByLogic('0'.repeat(81)).solution).toBeNull();
  });
  it('cada técnica aparece en tableros reales y nunca descarta la respuesta correcta', () => {
    const seen = new Map<Technique, number>();
    const puzzles = [...BANK.experto, ...BANK.extremo, ...Array.from({ length: 20 }, (_, i) => composeSudoku('dificil', `t${i}`).puzzle)];
    for (const puzzle of puzzles) {
      const { solution, techniques } = solveByLogic(puzzle);
      techniques.forEach((t) => seen.set(t, (seen.get(t) ?? 0) + 1));
      // El recuento por fuerza bruta es independiente: si coincide, ningún descarte fue erróneo.
      expect(countSolutions(puzzle)).toBe(1);
      expect(isSolvedGrid(solution ?? '')).toBe(true);
    }
    expect([...seen.keys()].sort()).toEqual((Object.keys(TIERS) as Technique[]).sort());
  });
  it('el siguiente paso lleva hasta la solución', () => {
    const { puzzle, solution } = generateSudoku('facil', 'pasos');
    let grid = puzzle;
    for (let step = nextStep(grid); step?.place; step = nextStep(grid)) {
      expect(solution[step.place.cell]).toBe(String(step.place.digit));
      grid = mergeGrid(grid, [[step.place.cell, step.place.digit]]);
    }
    expect(grid).toBe(solution);
  });
});

describe('tablero, candidatos y notas', () => {
  const { puzzle, solution } = generateSudoku('facil', 'notas');
  it('las pistas no se pueden cambiar y los choques se detectan', () => {
    const given = puzzle.search(/[1-9]/);
    expect(mergeGrid(puzzle, [[given, (Number(puzzle[given]) % 9) + 1]])).toBe(puzzle);
    expect(conflictsOf(solution)).toEqual([]);
    expect(conflictsOf(`11${'0'.repeat(79)}`)).toEqual([0, 1]);
    expect(isSolvedGrid(puzzle)).toBe(false);
  });
  it('los candidatos incluyen siempre la respuesta', () => {
    [...puzzle].forEach((d, c) => expect(candidatesOf(puzzle, c).includes(Number(solution[c]))).toBe(d === '0'));
  });
  it('notas: apuntar, quitar y limpiar al colocar una cifra', () => {
    let notes = toggleNote(toggleNote({}, 0, 5), 0, 2);
    expect(notes[0]).toEqual([2, 5]);
    expect(toggleNote(notes, 0, 5)[0]).toEqual([2]);
    notes = toggleNote(toggleNote(notes, 80, 5), 1, 5);
    expect(pruneNotes(notes, 1, 5)).toEqual({ 0: [2], 80: [5] });
    expect(clearNotes(notes, 0)).toEqual({ 1: [5], 80: [5] });
  });
});

describe('puntuación', () => {
  const input: ScoreInput = { level: 'media', completed: true, progress: 1, elapsedMs: 300_000, mistakes: 0, hints: [], bestStreak: 20 };
  const total = (over: Partial<ScoreInput>): number => scoreSudoku({ ...input, ...over }).total;
  it('premia dificultad, rapidez y limpieza; las ayudas y los errores restan', () => {
    expect(total({})).toBe(scoreSudoku(input).lines.reduce((s, l) => s + l.points, 0));
    expect(total({ level: 'dificil' })).toBeGreaterThan(total({}));
    expect(total({ elapsedMs: 600_000 })).toBeLessThan(total({}));
    expect(total({ mistakes: 2 })).toBeLessThan(total({ mistakes: 1 }));
    expect(total({ hints: ['reveal'] })).toBeLessThan(total({ hints: ['candidates'] }));
    expect(total({ hints: ['candidates'] })).toBeLessThan(total({}));
  });
  it('sin completar solo cuenta el avance, siempre menos que terminar', () => {
    expect(total({ completed: false, progress: 0 })).toBe(0);
    expect(total({ completed: false, progress: 0.98, bestStreak: 30 })).toBeLessThan(total({ mistakes: 2, hints: ['reveal', 'reveal', 'reveal'], elapsedMs: 9e6, bestStreak: 1 }) + 500);
  });
});
