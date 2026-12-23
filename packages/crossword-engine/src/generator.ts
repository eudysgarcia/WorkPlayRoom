import { createRng } from '@sopa/engine/rng';
import { BANK, BANK_VERSION } from './bank';
import type { BankEntry } from './bank';
import { crosswordProblems } from './grid';
import { CrosswordError } from './types';
import type { CrosswordDirection, CrosswordEntry, CrosswordLevel, CrosswordPuzzle, CrosswordTheme } from './types';

export const LEVEL_RULES: Readonly<Record<CrosswordLevel, { size: number; words: number; min: number; targetMs: number }>> = {
  facil: { size: 9, words: 8, min: 7, targetMs: 150_000 },
  media: { size: 11, words: 13, min: 11, targetMs: 300_000 },
  dificil: { size: 13, words: 18, min: 15, targetMs: 540_000 },
};
const ATTEMPTS = 12;

interface Placed {
  entry: BankEntry;
  row: number;
  col: number;
  direction: CrosswordDirection;
}

/** Fácil solo usa vocabulario común; difícil prefiere el nivel 2 y completa con el resto. */
function poolFor(level: CrosswordLevel, theme: CrosswordTheme, size: number): BankEntry[] {
  const pool = BANK.filter((e) => (theme === 'todos' || e.theme === theme) && e.answer.length >= 3 && e.answer.length <= size);
  return level === 'facil' ? pool.filter((e) => e.level === 1) : pool;
}

class Layout {
  readonly placed: Placed[] = [];
  private readonly letters = new Map<number, { letter: string; across: boolean; down: boolean }>();
  constructor(private readonly size: number) {}

  private at(row: number, col: number) {
    return row < 0 || col < 0 || row >= this.size || col >= this.size ? undefined : this.letters.get(row * this.size + col);
  }

  /** Cruces que lograría, o `null` si no cabe sin formar palabras sin pista. */
  private crossings(answer: string, row: number, col: number, direction: CrosswordDirection): number | null {
    const [dr, dc] = direction === 'across' ? [0, 1] : [1, 0];
    const last = answer.length - 1;
    if (row < 0 || col < 0 || row + dr * last >= this.size || col + dc * last >= this.size) return null;
    if (this.at(row - dr, col - dc) || this.at(row + dr * (last + 1), col + dc * (last + 1))) return null;
    let crossings = 0;
    for (let i = 0; i <= last; i++) {
      const [r, c] = [row + dr * i, col + dc * i];
      const here = this.at(r, c);
      if (here) {
        if (here.letter !== answer[i] || here[direction]) return null;
        crossings++;
      } else if (this.at(r + dc, c + dr) || this.at(r - dc, c - dr)) return null;
    }
    return crossings;
  }

  put(entry: BankEntry, row: number, col: number, direction: CrosswordDirection): void {
    const [dr, dc] = direction === 'across' ? [0, 1] : [1, 0];
    [...entry.answer].forEach((letter, i) => {
      const cell = (row + dr * i) * this.size + col + dc * i;
      const here = this.letters.get(cell) ?? { letter, across: false, down: false };
      this.letters.set(cell, { ...here, [direction]: true });
    });
    this.placed.push({ entry, row, col, direction });
  }

  /** Coloca la palabra donde más se cruce y más cerca quede del centro. */
  add(entry: BankEntry): boolean {
    let best: { row: number; col: number; direction: CrosswordDirection; value: number } | null = null;
    for (const [cell, { letter, across, down }] of this.letters) {
      if (across && down) continue;
      const direction: CrosswordDirection = across ? 'down' : 'across';
      const [r, c] = [Math.floor(cell / this.size), cell % this.size];
      for (let i = entry.answer.indexOf(letter); i !== -1; i = entry.answer.indexOf(letter, i + 1)) {
        const [row, col] = direction === 'across' ? [r, c - i] : [r - i, c];
        const crossings = this.crossings(entry.answer, row, col, direction);
        if (!crossings) continue;
        const value = crossings * 100 - Math.abs(r - this.size / 2) - Math.abs(c - this.size / 2);
        if (!best || value > best.value) best = { row, col, direction, value };
      }
    }
    if (!best) return false;
    this.put(entry, best.row, best.col, best.direction);
    return true;
  }
}

function finish(placed: readonly Placed[], id: string, level: CrosswordLevel, theme: CrosswordTheme): CrosswordPuzzle {
  const top = Math.min(...placed.map((p) => p.row));
  const left = Math.min(...placed.map((p) => p.col));
  const end = (p: Placed, axis: 'row' | 'col'): number => p[axis] + ((p.direction === 'across') === (axis === 'col') ? p.entry.answer.length : 1);
  const rows = Math.max(...placed.map((p) => end(p, 'row'))) - top;
  const cols = Math.max(...placed.map((p) => end(p, 'col'))) - left;
  const start = (p: Placed): number => (p.row - top) * cols + p.col - left;
  const starts = [...new Set(placed.map(start))].sort((a, b) => a - b);
  const entries = [...placed]
    .sort((a, b) => start(a) - start(b) || a.direction.localeCompare(b.direction))
    .map((p, i): CrosswordEntry => ({
      id: i,
      number: starts.indexOf(start(p)) + 1,
      direction: p.direction,
      row: p.row - top,
      col: p.col - left,
      length: p.entry.answer.length,
      clue: p.entry.clue,
      answer: p.entry.answer,
      display: p.entry.display,
    }));
  return { id, version: BANK_VERSION, language: 'es', level, theme, rows, cols, entries };
}

/**
 * Crucigrama determinista: la misma semilla da siempre el mismo. Las palabras y sus pistas salen del banco revisado;
 * solo se calcula su colocación, y nada se entrega sin pasar `crosswordProblems`.
 */
export function generateCrossword(level: CrosswordLevel, theme: CrosswordTheme, seed: string): CrosswordPuzzle {
  const { size, words, min } = LEVEL_RULES[level];
  const pool = poolFor(level, theme, size);
  let best: readonly Placed[] = [];
  for (let attempt = 0; attempt < ATTEMPTS && best.length < words; attempt++) {
    const rng = createRng(`crucigrama|${BANK_VERSION}|${level}|${theme}|${seed}|${attempt}`);
    let queue = rng.shuffle(pool);
    if (level === 'dificil') queue = [...queue.filter((e) => e.level === 2), ...queue.filter((e) => e.level === 1)];
    const first = queue.find((e) => e.answer.length >= 6) ?? queue[0];
    if (!first) break;
    const layout = new Layout(size);
    layout.put(first, Math.floor(size / 2), Math.floor((size - first.answer.length) / 2), 'across');
    const used = new Set([first.answer]);
    for (const entry of queue) {
      if (layout.placed.length >= words) break;
      if (!used.has(entry.answer) && layout.add(entry)) used.add(entry.answer);
    }
    if (layout.placed.length > best.length) best = layout.placed;
  }
  if (best.length < min) throw new CrosswordError('No se pudo armar un crucigrama con ese tema y dificultad.');
  const puzzle = finish(best, seed, level, theme);
  const problems = crosswordProblems(puzzle);
  if (problems.length > 0) throw new CrosswordError(problems.join('; '));
  return puzzle;
}
