import { bitCount, digitOf, digitsOf } from './candidates';
import type { Work } from './candidates';
import { ALL_DIGITS, boxOf, PEERS, SUDOKU_CELLS, UNITS } from './constants';
import type { Step, SudokuTier, Technique } from './types';

const at = (work: Work, cell: number): number => work.candidates[cell] ?? 0;

/** Paso que descarta `mask` en `targets`, o `null` si no cambiaría nada. */
function eliminate(work: Work, technique: Technique, cells: readonly number[], mask: number, targets: readonly number[]): Step | null {
  const removals = targets.filter((c) => (at(work, c) & mask) !== 0).map((cell) => ({ cell, mask }));
  return removals.length > 0 ? { technique, cells, digits: digitsOf(mask), place: null, removals } : null;
}

function* combinations(items: readonly number[], size: number, from = 0): Generator<number[]> {
  if (size === 0) {
    yield [];
    return;
  }
  for (let i = from; i <= items.length - size; i++) {
    for (const rest of combinations(items, size - 1, i + 1)) yield [items[i] ?? 0, ...rest];
  }
}

function nakedSingle(work: Work): Step | null {
  for (let cell = 0; cell < SUDOKU_CELLS; cell++) {
    const mask = at(work, cell);
    if (mask === 0 || (mask & (mask - 1)) !== 0) continue;
    const digit = digitOf(mask);
    return { technique: 'naked-single', cells: [cell], digits: [digit], place: { cell, digit }, removals: [] };
  }
  return null;
}

function hiddenSingle(work: Work): Step | null {
  for (const unit of UNITS) {
    let once = 0;
    let twice = 0;
    for (const c of unit) {
      const mask = at(work, c);
      twice |= once & mask;
      once |= mask;
    }
    const unique = once & ~twice;
    if (unique === 0) continue;
    const bit = unique & -unique;
    const cell = unit.find((c) => (at(work, c) & bit) !== 0) ?? 0;
    return { technique: 'hidden-single', cells: [cell], digits: [digitOf(bit)], place: { cell, digit: digitOf(bit) }, removals: [] };
  }
  return null;
}

/** Una cifra que, dentro de una unidad, solo cabe donde se cruza con otra, sale del resto de esa otra. */
function intersections(work: Work): Step | null {
  for (const [index, unit] of UNITS.entries()) {
    const isBox = index >= 18;
    for (let bit = 1; bit <= ALL_DIGITS; bit <<= 1) {
      const spots = unit.filter((c) => (at(work, c) & bit) !== 0);
      const [first] = spots;
      if (first === undefined || spots.length < 2 || spots.length > 3) continue;
      const others = isBox ? UNITS.slice(0, 18).filter((u) => u.includes(first)) : [UNITS[18 + boxOf(first)] ?? []];
      for (const other of others) {
        if (!spots.every((c) => other.includes(c))) continue;
        const step = eliminate(work, isBox ? 'pointing' : 'box-line', spots, bit, other.filter((c) => !spots.includes(c)));
        if (step) return step;
      }
    }
  }
  return null;
}

/** `size` casillas de una unidad que solo admiten `size` cifras entre todas. */
function nakedSubset(work: Work, size: 2 | 3): Step | null {
  for (const unit of UNITS) {
    const open = unit.filter((c) => at(work, c) !== 0);
    if (open.length <= size) continue;
    for (const group of combinations(open.filter((c) => bitCount(at(work, c)) <= size), size)) {
      const union = group.reduce((mask, c) => mask | at(work, c), 0);
      if (bitCount(union) !== size) continue;
      const step = eliminate(work, size === 2 ? 'naked-pair' : 'naked-triple', group, union, open.filter((c) => !group.includes(c)));
      if (step) return step;
    }
  }
  return null;
}

/** `size` cifras que en una unidad solo caben en `size` casillas: esas casillas pierden lo demás. */
function hiddenSubset(work: Work, size: 2 | 3): Step | null {
  for (const unit of UNITS) {
    const open = unit.filter((c) => at(work, c) !== 0);
    if (open.length <= size) continue;
    const digits = digitsOf(open.reduce((mask, c) => mask | at(work, c), 0));
    for (const group of combinations(digits, size)) {
      const mask = group.reduce((m, d) => m | (1 << (d - 1)), 0);
      const spots = open.filter((c) => (at(work, c) & mask) !== 0);
      if (spots.length !== size) continue;
      const step = eliminate(work, size === 2 ? 'hidden-pair' : 'hidden-triple', spots, ALL_DIGITS & ~mask, spots);
      if (step) return { ...step, digits: group };
    }
  }
  return null;
}

/** Una cifra repartida en `size` líneas paralelas sobre las mismas `size` perpendiculares. */
function fish(work: Work, size: 2 | 3): Step | null {
  for (const [base, cover] of [[0, 9], [9, 0]] as const) {
    for (let bit = 1; bit <= ALL_DIGITS; bit <<= 1) {
      const spots = Array.from({ length: 9 }, (_, i) => (UNITS[base + i] ?? []).flatMap((c, k) => ((at(work, c) & bit) !== 0 ? [k] : [])));
      const usable = spots.flatMap((s, i) => (s.length >= 2 && s.length <= size ? [i] : []));
      for (const lines of combinations(usable, size)) {
        const crossings = [...new Set(lines.flatMap((i) => spots[i] ?? []))];
        if (crossings.length !== size) continue;
        const pattern = lines.flatMap((i) => (spots[i] ?? []).map((k) => UNITS[base + i]?.[k] ?? 0));
        const targets = crossings.flatMap((k) => (UNITS[cover + k] ?? []).filter((_, i) => !lines.includes(i)));
        const step = eliminate(work, size === 2 ? 'x-wing' : 'swordfish', pattern, bit, targets);
        if (step) return step;
      }
    }
  }
  return null;
}

/** Pivote XY con dos pinzas XZ e YZ: en una de las dos va Z, así que sale de donde ambas miran. */
function xyWing(work: Work): Step | null {
  for (let pivot = 0; pivot < SUDOKU_CELLS; pivot++) {
    const xy = at(work, pivot);
    if (bitCount(xy) !== 2) continue;
    const pincers = (PEERS[pivot] ?? []).filter((c) => bitCount(at(work, c)) === 2 && bitCount(at(work, c) & xy) === 1);
    for (const [a = 0, b = 0] of combinations(pincers, 2)) {
      const z = at(work, a) & at(work, b) & ~xy;
      if (bitCount(z) !== 1 || ((at(work, a) | at(work, b)) & xy) !== xy) continue;
      const seesBoth = (PEERS[a] ?? []).filter((c) => c !== pivot && c !== b && (PEERS[b] ?? []).includes(c));
      const step = eliminate(work, 'xy-wing', [pivot, a, b], z, seesBoth);
      if (step) return step;
    }
  }
  return null;
}

const BY_TIER: readonly (readonly ((work: Work) => Step | null)[])[] = [
  [nakedSingle, hiddenSingle],
  [intersections, (w) => nakedSubset(w, 2), (w) => hiddenSubset(w, 2)],
  [(w) => nakedSubset(w, 3), (w) => hiddenSubset(w, 3), (w) => fish(w, 2)],
  [xyWing, (w) => fish(w, 3)],
];

/** El paso más sencillo disponible. */
export function findStep(work: Work, maxTier: SudokuTier): Step | null {
  for (const techniques of BY_TIER.slice(0, maxTier)) {
    for (const find of techniques) {
      const step = find(work);
      if (step) return step;
    }
  }
  return null;
}
