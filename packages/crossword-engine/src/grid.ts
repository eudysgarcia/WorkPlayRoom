import type { CrosswordEntry, CrosswordEntryView, CrosswordPuzzle, CrosswordView } from './types';

/** Casillas de una entrada, como índices fila a fila. */
export function cellsOf(view: Pick<CrosswordView, 'cols'>, entry: CrosswordEntryView): number[] {
  const step = entry.direction === 'across' ? 1 : view.cols;
  return Array.from({ length: entry.length }, (_, i) => entry.row * view.cols + entry.col + i * step);
}

/** Entradas que pasan por cada casilla blanca. Las que no aparecen están bloqueadas. */
export function cellMap(view: CrosswordView): Map<number, CrosswordEntryView[]> {
  const map = new Map<number, CrosswordEntryView[]>();
  for (const entry of view.entries) for (const cell of cellsOf(view, entry)) map.set(cell, [...(map.get(cell) ?? []), entry]);
  return map;
}

/** Quita las respuestas y todo lo que permitiría deducirlas. */
export function publicView({ rows, cols, entries }: CrosswordPuzzle): CrosswordView {
  return {
    rows,
    cols,
    entries: entries.map(({ id, number, direction, row, col, length, clue }) => ({ id, number, direction, row, col, length, clue })),
  };
}

export function solutionOf(puzzle: CrosswordPuzzle): Map<number, string> {
  const letters = new Map<number, string>();
  for (const entry of puzzle.entries) cellsOf(puzzle, entry).forEach((cell, i) => letters.set(cell, entry.answer[i] ?? ''));
  return letters;
}

/** Defectos de un crucigrama; vacío si es correcto. */
export function crosswordProblems(puzzle: CrosswordPuzzle): string[] {
  const problems: string[] = [];
  const letters = new Map<number, string>();
  const { rows, cols, entries } = puzzle;
  const taken = new Map<string, CrosswordEntry>();
  entries.forEach((entry, i) => {
    const { row, col, answer, length, direction } = entry;
    if (entry.id !== i) problems.push(`${answer}: identificador fuera de orden`);
    if (length !== answer.length || !/^[A-ZÑ]{2,}$/.test(answer)) problems.push(`${answer}: respuesta no válida`);
    if (!entry.clue.trim()) problems.push(`${answer}: sin pista`);
    if (row < 0 || col < 0 || (direction === 'across' ? col + length > cols || row >= rows : row + length > rows || col >= cols)) problems.push(`${answer}: fuera del tablero`);
    if (entries.some((e) => e !== entry && e.answer === answer)) problems.push(`${answer}: repetida`);
    cellsOf(puzzle, entry).forEach((cell, n) => {
      const letter = answer[n] ?? '';
      if ((letters.get(cell) ?? letter) !== letter) problems.push(`${answer}: cruce incorrecto`);
      letters.set(cell, letter);
      const key = `${cell}:${direction}`;
      if (taken.has(key)) problems.push(`${answer}: solapada`);
      taken.set(key, entry);
    });
  });
  // Toda serie de dos o más letras seguidas debe ser una entrada completa.
  for (const direction of ['across', 'down'] as const) {
    const [outer, inner] = direction === 'across' ? [rows, cols] : [cols, rows];
    for (let o = 0; o < outer; o++) {
      let run = 0;
      for (let i = 0; i <= inner; i++) {
        const cell = direction === 'across' ? o * cols + i : i * cols + o;
        if (i < inner && letters.has(cell)) {
          run++;
          continue;
        }
        const start = i - run;
        if (run > 1 && !entries.some((e) => e.direction === direction && e.length === run && (direction === 'across' ? e.row === o && e.col === start : e.col === o && e.row === start))) {
          problems.push(`serie sin pista en ${direction} ${o},${start}`);
        }
        run = 0;
      }
    }
  }
  // Todas conectadas: ninguna palabra queda aislada.
  const map = cellMap(puzzle);
  const seen = new Set<number>(entries.length > 0 ? [0] : []);
  const queue = [...seen];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    const entry = entries[id];
    if (!entry) break;
    for (const cell of cellsOf(puzzle, entry)) {
      for (const other of map.get(cell) ?? []) {
        if (seen.has(other.id)) continue;
        seen.add(other.id);
        queue.push(other.id);
      }
    }
  }
  if (seen.size !== entries.length) problems.push('hay palabras sin cruzar');
  // Numeración corrida, de izquierda a derecha y de arriba abajo.
  const starts = [...new Set(entries.map((e) => e.row * cols + e.col))].sort((a, b) => a - b);
  for (const e of entries) if (starts.indexOf(e.row * cols + e.col) + 1 !== e.number) problems.push(`${e.answer}: numeración incorrecta`);
  return problems;
}

/** Identifica una pista en pocas letras, para recordar cuáles ya salieron. */
export function clueKey(clue: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < clue.length; i++) h = Math.imul(h ^ clue.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
