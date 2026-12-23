import {
  areAmbiguous, boardProblems, CATEGORIES, checkSelection, createRng, DICTIONARY, difficultySpread, directionBetween,
  DIRECTIONS, EngineError, findOccurrences, generateBoard, generateFairBoards, lineCells, maxWordsForSize,
  measureDifficulty, normalizeWord, pickWords, readLine, snapToLine, toWord, wordPoints,
} from '@sopa/engine';
import type { Direction, ThemeId } from '@sopa/engine';
import { describe, expect, it } from 'vitest';

const PRESETS: { size: number; count: number; directions: Direction[] }[] = [
  { size: 8, count: 5, directions: ['E', 'S'] },
  { size: 10, count: 10, directions: ['E', 'S', 'SE', 'NE'] },
  { size: 12, count: 12, directions: [...DIRECTIONS] },
  { size: 15, count: 20, directions: [...DIRECTIONS] },
];
const THEMES: ThemeId[] = ['todas', ...CATEGORIES.map((c) => c.id)];

function build(size: number, count: number, directions: Direction[], theme: ThemeId, seed: string) {
  const words = pickWords({ theme, count, size, seed });
  return { words, config: { size, words, directions } };
}

describe('normalización', () => {
  it.each([
    ['árbol', 'ARBOL'], ['España', 'ESPAÑA'], ['pingüino', 'PINGUINO'], ['Costa Rica', 'COSTARICA'],
    ['n\u0303andu\u0301', 'ÑANDU'], ['rock-and-roll!', 'ROCKANDROLL'],
  ])('%s → %s', (input, output) => {
    expect(normalizeWord(input)).toBe(output);
    expect(normalizeWord(output)).toBe(output);
  });
  it('conserva la ortografía visible', () => {
    expect(toWord('Árbol')).toEqual({ display: 'ÁRBOL', letters: 'ARBOL' });
  });
});

describe('diccionario', () => {
  it('no tiene repetidas dentro de una categoría ni longitudes fuera de rango', () => {
    const seen = new Set<string>();
    for (const e of DICTIONARY) {
      const key = `${e.category}:${e.letters}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      expect(e.length).toBe(e.letters.length);
      expect(e.length, e.display).toBeGreaterThanOrEqual(3);
      expect(e.length, e.display).toBeLessThanOrEqual(15);
    }
  });
  it.each(THEMES)('%s alcanza para el máximo de palabras de cualquier tamaño', (theme) => {
    for (let size = 8; size <= 15; size++) {
      const words = pickWords({ theme, count: maxWordsForSize(size), size, seed: `max${size}` });
      expect(new Set(words.map((w) => w.letters)).size).toBe(maxWordsForSize(size));
      words.forEach((a, i) => words.slice(i + 1).forEach((b) => expect(areAmbiguous(a.letters, b.letters)).toBe(false)));
    }
  });
  it('evita repetir palabras de la partida anterior', () => {
    const first = pickWords({ theme: 'todas', count: 10, size: 10, seed: 'a' });
    const second = pickWords({ theme: 'todas', count: 10, size: 10, seed: 'a', avoid: first.map((w) => w.letters) });
    expect(second.filter((w) => first.some((f) => f.letters === w.letters))).toEqual([]);
  });
});

describe('geometría', () => {
  it('reconoce las 8 direcciones y rechaza lo no alineado', () => {
    for (const d of DIRECTIONS) {
      const cells = lineCells({ row: 5, col: 5 }, d, 4);
      expect(directionBetween({ row: 5, col: 5 }, cells[3] ?? { row: 0, col: 0 })).toBe(d);
    }
    expect(directionBetween({ row: 0, col: 0 }, { row: 1, col: 3 })).toBeNull();
    expect(directionBetween({ row: 2, col: 2 }, { row: 2, col: 2 })).toBeNull();
  });
  it('ajusta el arrastre a la recta más cercana sin salirse', () => {
    expect(snapToLine({ row: 0, col: 0 }, { row: 1, col: 5 }, 8)).toEqual({ row: 0, col: 5 });
    expect(snapToLine({ row: 0, col: 0 }, { row: 5, col: 4 }, 8)).toEqual({ row: 5, col: 5 });
    expect(snapToLine({ row: 5, col: 0 }, { row: 7, col: 5 }, 8)).toEqual({ row: 5, col: 5 });
    expect(snapToLine({ row: 6, col: 0 }, { row: 7, col: 1 }, 8)).toEqual({ row: 7, col: 1 });
    expect(snapToLine({ row: 6, col: 0 }, { row: 7, col: 2 }, 8)).toEqual({ row: 7, col: 1 });
  });
});

describe('generador', () => {
  it.each(PRESETS)('480 tableros válidos y resolubles de $size×$size', ({ size, count, directions }) => {
    for (let i = 0; i < 480; i++) {
      const theme = THEMES[i % THEMES.length] ?? 'todas';
      const { config } = build(size, count, directions, theme, `s${i}`);
      const board = generateBoard(config, { seed: `s${i}` });
      expect(boardProblems(board, directions)).toEqual([]);
      expect(board.placements).toHaveLength(count);
    }
  });
  it('resuelve configuraciones extremas (máximo de palabras, dos direcciones)', () => {
    const pairs: Direction[][] = [['E', 'S'], ['E', 'W'], ['N', 'S'], ['SE', 'NW'], [...DIRECTIONS]];
    let failures = 0;
    for (const directions of pairs) {
      for (let size = 8; size <= 15; size++) {
        const { config } = build(size, maxWordsForSize(size), directions, 'todas', `x${size}`);
        try {
          expect(boardProblems(generateBoard(config, { seed: `x${size}` }), directions)).toEqual([]);
        } catch (error) {
          expect(error).toBeInstanceOf(EngineError);
          failures++;
        }
      }
    }
    console.info(`configuraciones extremas sin solución: ${failures}/40`);
    expect(failures).toBeLessThanOrEqual(8); // solo diagonales puras a tablero lleno
  });
  it('es determinista por semilla', () => {
    const { config } = build(12, 12, [...DIRECTIONS], 'animales', 'fija');
    expect(generateBoard(config, { seed: 'fija' })).toEqual(generateBoard(config, { seed: 'fija' }));
    expect(generateBoard(config, { seed: 'fija' }).rows).not.toEqual(generateBoard(config, { seed: 'otra' }).rows);
  });
  it('mantiene la secuencia del RNG (cambiarla exige subir GENERATOR_VERSION)', () => {
    const rng = createRng('sopa');
    expect([rng.int(1000), rng.int(1000), rng.int(1000)]).toMatchInlineSnapshot(`
      [
        155,
        771,
        407,
      ]
    `);
  });
  it('permite cruces', () => {
    let crossings = 0;
    for (let i = 0; i < 20; i++) {
      crossings += generateBoard(build(15, 20, [...DIRECTIONS], 'todas', `c${i}`).config, { seed: `c${i}` }).difficulty.crossings;
    }
    expect(crossings).toBeGreaterThan(20);
  });
  it('falla de forma controlada y acotada si es imposible', () => {
    const words = ['ABCDEFGH', 'BCDFGHJK', 'CDFGHJKL', 'DFGHJKLM', 'FGHJKLMN', 'GHJKLMNP', 'HJKLMNPQ', 'JKLMNPQR', 'KLMNPQRS'].map(toWord);
    expect(() => generateBoard({ size: 8, words, directions: ['E'] }, { seed: 'z' })).toThrow(expect.objectContaining({ code: 'GENERATION_FAILED' }));
  });
  it.each([
    { size: 7, words: ['GATO'], directions: ['E'] },
    { size: 8, words: ['RINOCERONTE'], directions: ['E'] },
    { size: 8, words: ['SOL', 'GIRASOL'], directions: ['E'] },
    { size: 8, words: ['ROMA', 'AMOR'], directions: ['E'] },
    { size: 8, words: ['GATO'], directions: [] },
    { size: 8, words: [], directions: ['E'] },
  ] as { size: number; words: string[]; directions: Direction[] }[])('rechaza configuración inválida $size $words', (c) => {
    expect(() => generateBoard({ ...c, words: c.words.map(toWord) }, { seed: 'z' })).toThrow(expect.objectContaining({ code: 'INVALID_CONFIG' }));
  });
});

describe('selecciones', () => {
  const { config } = build(10, 8, [...DIRECTIONS], 'todas', 'sel');
  const board = generateBoard(config, { seed: 'sel' });
  const p = board.placements[0];
  if (!p) throw new Error('sin palabras');
  it('acepta la palabra en ambos sentidos', () => {
    expect(checkSelection(board, p.start, p.end, new Set())).toMatchObject({ ok: true });
    expect(checkSelection(board, p.end, p.start, new Set())).toMatchObject({ ok: true });
    expect(readLine(board.rows, p.start, p.end)).toBe(p.word.letters);
  });
  it('rechaza lo demás con su motivo', () => {
    const o = { row: 0, col: 0 };
    expect(checkSelection(board, p.start, p.end, new Set([p.word.letters]))).toEqual({ ok: false, reason: 'ALREADY_FOUND' });
    expect(checkSelection(board, o, { row: 10, col: 0 }, new Set())).toEqual({ ok: false, reason: 'OUT_OF_BOUNDS' });
    expect(checkSelection(board, o, { row: 0.5, col: 0 }, new Set())).toEqual({ ok: false, reason: 'OUT_OF_BOUNDS' });
    expect(checkSelection(board, o, { row: 1, col: 2 }, new Set())).toEqual({ ok: false, reason: 'NOT_ALIGNED' });
    expect(checkSelection(board, o, { row: 0, col: 1 }, new Set())).toEqual({ ok: false, reason: 'NOT_A_WORD' });
  });
  it('cuenta un palíndromo una sola vez', () => {
    expect(findOccurrences(['OSOXX', 'XXXXX', 'XXXXX', 'XXXXX', 'XXXXX'], 'OSO')).toHaveLength(1);
  });
});

describe('dificultad y equidad', () => {
  it('puntúa más alto lo invertido que lo directo', () => {
    const words = pickWords({ theme: 'todas', count: 10, size: 12, seed: 'd' });
    const mean = (directions: Direction[]): number => {
      let sum = 0;
      for (let i = 0; i < 20; i++) sum += generateBoard({ size: 12, words, directions }, { seed: `d${i}` }).difficulty.total;
      return sum / 20;
    };
    expect(mean(['E', 'S'])).toBeLessThan(mean(['SE', 'NE']));
    expect(mean(['SE', 'NE'])).toBeLessThan(mean(['NW', 'SW']));
  });
  it('la métrica es reproducible desde el tablero', () => {
    const b = generateBoard(build(10, 10, [...DIRECTIONS], 'todas', 'm').config, { seed: 'm' });
    expect(measureDifficulty(b.rows, b.placements)).toEqual(b.difficulty);
  });
  it.each(PRESETS)('8 tableros distintos y equilibrados de $size×$size, 25 partidas', ({ size, count, directions }) => {
    let fallbacks = 0;
    for (let i = 0; i < 25; i++) {
      const { config, words } = build(size, count, directions, THEMES[i % THEMES.length] ?? 'todas', `f${i}`);
      const fair = generateFairBoards(config, { seed: `f${i}`, count: 8, tolerance: 0.06 });
      if (fair.usedFallback) fallbacks++;
      expect(fair.spread).toBeLessThanOrEqual(fair.usedFallback ? 0.12 : 0.06);
      expect(difficultySpread(fair.boards)).toBeCloseTo(fair.spread);
      expect(new Set(fair.boards.map((b) => b.rows.join(''))).size).toBe(8);
      for (const b of fair.boards) {
        expect(boardProblems(b, directions)).toEqual([]);
        expect(b.placements.map((p) => p.word.letters)).toEqual(words.map((w) => w.letters));
        expect(b.difficulty.byDirection).toEqual(fair.boards[0]?.difficulty.byDirection);
      }
    }
    expect(fallbacks).toBe(0);
  });
  it('avisa si no logra equilibrio', () => {
    const { config } = build(10, 10, [...DIRECTIONS], 'todas', 'u');
    expect(() => generateFairBoards(config, { seed: 'u', count: 8, tolerance: 0, maxRounds: 1 })).toThrow(expect.objectContaining({ code: 'UNFAIR_BOARDS' }));
  });
});

it('puntos por longitud', () => {
  expect([3, 4, 5, 6, 7, 8, 9, 12].map(wordPoints)).toEqual([10, 10, 20, 20, 30, 30, 40, 40]);
});
