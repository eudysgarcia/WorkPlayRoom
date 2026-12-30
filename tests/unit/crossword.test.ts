import {
  cellsOf, clueKey, CROSSWORD_LEVELS, CROSSWORD_THEMES, crosswordProblems, generateCrosswordV1, HAND_BANK, LEVEL_RULES, normalizeAnswer, publicView, scoreCrossword, solutionOf,
} from '@sopa/crossword-engine';
import { allEntries, generateCrossword } from '@sopa/crossword-engine/bank';
import type { CrosswordPuzzle, CrosswordTheme } from '@sopa/crossword-engine';
import { describe, expect, it } from 'vitest';

const BANK = allEntries();
/** Lo que daba la versión publicada antes del banco grande. */
const V1_ANSWERS = ['SOL', 'HUESO', 'HORNO', 'GATO', 'JABON', 'MANZANA', 'MIEL', 'AIRE'];
const THEMES: CrosswordTheme[] = ['todos', ...CROSSWORD_THEMES.map((t) => t.id)];

describe('banco de Cruzao', () => {
  it('cada entrada tiene respuesta, pista propia y no se delata', () => {
    const told = (e: (typeof BANK)[number]): boolean => e.clue.split(/[^\p{L}]+/u).some((w) => normalizeAnswer(w) === e.answer);
    const text = (e: (typeof BANK)[number]): string => `${e.display}: ${e.clue}`;
    expect(BANK.filter((e) => !/^[A-ZÑ]{2,13}$/.test(e.answer) || e.clue.length < 4 || e.clue.length > 110 || /[<>{}^\n]/.test(e.clue)).map(text)).toEqual([]);
    expect(BANK.filter(told).map(text)).toEqual([]);
    expect(HAND_BANK.filter((e) => e.clue.length <= 8 || (e.answer.length > 3 && normalizeAnswer(e.clue.replaceAll(' ', '')).includes(e.answer))).map(text)).toEqual([]);
    expect(BANK.length).toBeGreaterThan(29_000);
    expect(new Set(BANK.map((e) => e.clue)).size).toBe(BANK.length);
    for (const { id } of CROSSWORD_THEMES) {
      const answers = HAND_BANK.filter((e) => e.theme === id).map((e) => e.answer);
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
  it('no repite ninguna pista mientras queden, y después vuelven las más antiguas', () => {
    let seen: string[] = [];
    for (let i = 0; i < 300; i++) seen = [...seen, ...generateCrossword('media', 'todos', `racha-${i}`, seen).entries.map((e) => clueKey(e.clue))];
    expect(new Set(seen).size).toBe(seen.length);
    // El tema más corto: se agota, pero sigue dando tableros y nada sale dos veces seguidas.
    let last: string[] = [];
    for (let i = 0; i < 60; i++) {
      const next = generateCrossword('facil', 'animales', `corta-${i}`, last).entries.map((e) => clueKey(e.clue));
      expect(last.slice(-8).filter((k) => next.includes(k))).toEqual([]);
      last = [...last.filter((k) => !next.includes(k)), ...next];
    }
  }, 20_000);
  it('sin memoria, dos crucigramas seguidos casi nunca comparten pistas', () => {
    const games = Array.from({ length: 40 }, (_, i) => new Set(generateCrossword('media', 'todos', `azar-${i}`).entries.map((e) => e.clue)));
    const shared = games.slice(1).reduce((sum, g, i) => sum + [...g].filter((c) => games[i]?.has(c)).length, 0);
    expect(shared).toBeLessThanOrEqual(5);
  });
  it('conserva los tableros de la versión 1, para las partidas ya guardadas', () => {
    const puzzle = generateCrosswordV1('facil', 'todos', 'x');
    expect(puzzle.version).toBe(1);
    expect(puzzle.entries.map((e) => e.answer)).toEqual(V1_ANSWERS);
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
