import {
  countAnswers, DEFAULT_CATEGORIES, DEFAULT_EXCLUDED, drawLetters, exampleFor, fitsLetter, listOf, normalizeStopAnswer, playableLetters, STOP_CATEGORIES,
} from '@sopa/stop-game-engine';
import { describe, expect, it } from 'vitest';

describe('respuestas de Termine', () => {
  it('las listas no tienen huecos ni repetidas', () => {
    for (const { id } of STOP_CATEGORIES) {
      const words = [...listOf(id)];
      expect(words.length, id).toBeGreaterThan(50);
      for (const [key, word] of words) expect(key.length, `${id}: ${word}`).toBeGreaterThan(1);
    }
  });
  it('normaliza sin confundir palabras', () => {
    expect(['  Águila ', 'NIÑO', 'nino', 'Coca-Cola', 'pingüino', '¡!'].map(normalizeStopAnswer)).toEqual(['AGUILA', 'NIÑO', 'NINO', 'COCACOLA', 'PINGUINO', '']);
  });
  it('solo mira la letra: no juzga si la respuesta existe', () => {
    expect(['Bolt', '  bolt ', 'Bxyz', 'Águila', 'B', '¡B!', ''].map((t) => fitsLetter('B', t))).toEqual([true, true, true, false, false, false, false]);
    expect(fitsLetter('A', 'Águila')).toBe(true);
    expect(fitsLetter('N', 'ñandú')).toBe(false);
  });
});

describe('letras de Termine', () => {
  it('nunca salen excluidas ni imposibles, y no se repiten', () => {
    const all = STOP_CATEGORIES.map((c) => c.id);
    for (const categories of [DEFAULT_CATEGORIES, all, ['color', 'marca', 'pelicula']]) {
      const letters = playableLetters(categories, DEFAULT_EXCLUDED);
      expect(letters.length, categories.join()).toBeGreaterThanOrEqual(15);
      for (const letter of letters) for (const c of categories) expect(exampleFor(c, letter), `${c} con ${letter}`).not.toBeNull();
    }
    const drawn = drawLetters(DEFAULT_CATEGORIES, DEFAULT_EXCLUDED, 8, 'x');
    expect(new Set(drawn).size).toBe(8);
    expect(drawLetters(DEFAULT_CATEGORIES, DEFAULT_EXCLUDED, 8, 'x')).toEqual(drawn);
    expect(playableLetters(DEFAULT_CATEGORIES, 'ABC')).not.toContain('A');
    expect(playableLetters(['Inventada'], '')).toContain('Ñ');
  });
});

describe('recuento del reto diario', () => {
  it('cien por respuesta distinta con la letra, sin consultar listas', () => {
    expect(countAnswers(['pelicula', 'animal', 'nombre', 'color'], 'B', ['Bolt', 'bólt', 'Ana', ''])).toMatchObject({ valid: 1, score: 100 });
    expect(countAnswers(['pelicula', 'animal'], 'B', ['Bolt', 'Ballena'])).toMatchObject({ valid: 2, score: 200 });
  });
});
