import {
  BANK, cellsOf, CROSSWORD_LEVELS, CROSSWORD_THEMES, crosswordProblems, generateCrossword, LEVEL_RULES, normalizeAnswer, publicView, scoreCrossword, solutionOf,
} from '@sopa/crossword-engine';
import type { CrosswordPuzzle, CrosswordTheme } from '@sopa/crossword-engine';
import { describe, expect, it } from 'vitest';

const THEMES: CrosswordTheme[] = ['todos', ...CROSSWORD_THEMES.map((t) => t.id)];

describe('banco de Cruzao', () => {
  it('cada entrada tiene respuesta, pista propia y no se delata', () => {
    for (const e of BANK) {
      expect(e.answer, e.display).toMatch(/^[A-ZÑ]{2,12}$/);
      expect(e.clue.length, e.display).toBeGreaterThan(8);
      expect(normalizeAnswer(e.clue.replaceAll(' ', '')).includes(e.answer) && e.answer.length > 3, `${e.display}: ${e.clue}`).toBe(false);
    }
    expect(new Set(BANK.map((e) => e.clue)).size).toBe(BANK.length);
    for (const { id } of CROSSWORD_THEMES) {
      const answers = BANK.filter((e) => e.theme === id).map((e) => e.answer);
      expect(new Set(answers).size, id).toBe(answers.length);
    }
  });
  it('normaliza tildes y signos, y conserva la Ñ', () => {
    expect(['león', 'pingüino', 'baño', 'bano', 'San-cho  2'].map(normalizeAnswer)).toEqual(['LEON', 'PINGUINO', 'BAÑO', 'BANO', 'SANCHO']);
    expect(BANK.find((e) => e.display === 'baño')?.answer).toBe('BAÑO');
  });
});

describe('generador de Cruzao', () => {
  it('todos los temas y niveles dan crucigramas correctos', () => {
    for (const level of CROSSWORD_LEVELS) {
      for (const theme of THEMES) {
        for (let i = 0; i < 25; i++) {
          const puzzle = generateCrossword(level, theme, `prueba-${i}`);
          expect(crosswordProblems(puzzle)).toEqual([]);
          expect(puzzle.entries.length).toBeGreaterThanOrEqual(LEVEL_RULES[level].min);
          expect(Math.max(puzzle.rows, puzzle.cols)).toBeLessThanOrEqual(LEVEL_RULES[level].size);
        }
      }
    }
  });
  it('es determinista y cambia con la semilla', () => {
    expect(generateCrossword('media', 'todos', 'a')).toEqual(generateCrossword('media', 'todos', 'a'));
    expect(generateCrossword('media', 'todos', 'a').entries).not.toEqual(generateCrossword('media', 'todos', 'b').entries);
  });
  it('el validador detecta cada defecto', () => {
    const puzzle = generateCrossword('facil', 'todos', 'x');
    const change = (i: number, patch: Partial<CrosswordPuzzle['entries'][number]>): CrosswordPuzzle => ({ ...puzzle, entries: puzzle.entries.map((e, n) => (n === i ? { ...e, ...patch } : e)) });
    const first = puzzle.entries[0];
    if (!first) throw new Error();
    expect(crosswordProblems(change(0, { answer: 'Ñ'.repeat(first.length) })).join()).toContain('cruce incorrecto');
    expect(crosswordProblems(change(0, { clue: ' ' })).join()).toContain('sin pista');
    expect(crosswordProblems(change(0, { number: 9 })).join()).toContain('numeración');
    expect(crosswordProblems(change(0, { row: 40 })).join()).toContain('fuera del tablero');
    expect(crosswordProblems({ ...puzzle, entries: puzzle.entries.slice(1).map((e, id) => ({ ...e, id })) })).not.toEqual([]);
  });
  it('la vista pública no lleva respuestas', () => {
    const puzzle = generateCrossword('media', 'animales', 'secreto');
    const text = JSON.stringify(publicView(puzzle));
    expect(text).not.toContain('answer');
    expect(text).not.toContain('display');
    for (const e of puzzle.entries) expect(text).not.toContain(e.answer);
    expect(solutionOf(puzzle).size).toBe(new Set(puzzle.entries.flatMap((e) => cellsOf(puzzle, e))).size);
  });
});

it('la puntuación premia completar rápido y sin ayudas, y nunca es negativa', () => {
  const base = { level: 'media', completed: true, letters: 60, elapsedMs: 100_000, helps: [] } as const;
  const best = scoreCrossword(base);
  expect(best.total).toBe(best.lines.reduce((s, l) => s + l.points, 0));
  expect(scoreCrossword({ ...base, elapsedMs: 900_000 }).total).toBeLessThan(best.total);
  expect(scoreCrossword({ ...base, helps: ['letter'] }).total).toBeLessThan(best.total);
  expect(scoreCrossword({ ...base, level: 'dificil' }).total).toBeGreaterThan(best.total);
  expect(scoreCrossword({ ...base, completed: false, letters: 0, helps: ['word'] }).total).toBe(0);
});
