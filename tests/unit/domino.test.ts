import { autoPlay, BONUS, chooseMove, createMatch, DOUBLE_SIX, endsOf, legalMoves, nextHand, PARTNERS, pass, pipsOf, play, SEATS, seating, teamOf, TILES, viewFrom } from '@sopa/domino-engine';
import type { Match, Move } from '@sopa/domino-engine';
import { createRng } from '@sopa/engine/rng';
import { describe, expect, it } from 'vitest';

const t = (a: number, b: number): number => TILES.findIndex(([x, y]) => x === Math.min(a, b) && y === Math.max(a, b));
const base = createMatch('base', { goal: 200, bonuses: true });
/** Mesa preparada: manos por asiento y fila de fichas de izquierda a derecha. */
const table = (hands: [number, number][][], line: [number, number][], change: Partial<Match> = {}): Match => ({
  ...base, hand: 2, turn: 0,
  hands: hands.map((h) => h.map(([a, b]) => t(a, b))),
  line: line.map(([left, right]) => ({ tile: t(left, right), left, right, seat: 0 as const })),
  ...change,
});
const must = (m: Match | null): Match => {
  if (!m) throw new Error('jugada no válida');
  return m;
};

describe('motor de Dominó', () => {
  it('reparte las 28 fichas, siete por persona, y abre el doble seis', () => {
    expect(TILES).toHaveLength(28);
    for (let i = 0; i < 300; i++) {
      const m = createMatch(`r${i}`, { goal: 200, bonuses: true });
      expect(m.hands.map((h) => h.length)).toEqual([7, 7, 7, 7]);
      expect(new Set(m.hands.flat()).size).toBe(28);
      expect(legalMoves(m, m.turn)).toEqual([{ tile: DOUBLE_SIX, end: 'right' }]);
    }
  });

  it('solo se juega en su turno y con ficha que encaje, y la ficha se gira sola', () => {
    const m = table([[[3, 5], [1, 1]], [[2, 2], [0, 0]], [[0, 1], [0, 2]], [[4, 4], [0, 4]]], [[5, 2]]);
    expect(play(m, 1, { tile: t(2, 2), end: 'right' })).toBeNull();
    expect(play(m, 0, { tile: t(1, 1), end: 'left' })).toBeNull();
    expect(play(m, 0, { tile: t(3, 5), end: 'right' })).toBeNull();
    const after = must(play(m, 0, { tile: t(3, 5), end: 'left' }));
    expect(after.line.map((p) => [p.left, p.right])).toEqual([[3, 5], [5, 2]]);
    expect([endsOf(after.line), after.origin, after.turn]).toEqual([[3, 2], 1, 1]);
  });

  it('pasar es obligado sin ficha y está prohibido con ella', () => {
    const m = table([[[3, 3]], [[1, 1], [0, 0]], [[2, 2]], [[4, 4]]], [[5, 2]]);
    const passed = must(pass(m));
    expect(passed).toMatchObject({ turn: 1, streak: 1, passed: [true, false, false, false] });
    expect(passed.lacks[0]).toEqual([5, 2]);
    expect(pass({ ...m, turn: 2 })).toBeNull();
  });

  it('quien se queda sin fichas gana y su pareja se anota todo lo que queda, también lo del compañero', () => {
    const m = must(play(table([[[2, 3]], [[6, 6]], [[5, 5]], [[0, 1]]], [[5, 2]]), 0, { tile: t(2, 3), end: 'right' }));
    expect(m.end).toEqual({ kind: 'domino', winner: 0, last: 0, points: 23, capicua: false });
    expect(m.points).toEqual([23, 0]);
    const next = nextHand(m, 's');
    expect(next).toMatchObject({ hand: 3, turn: 0, line: [], end: null });
    // Desde la segunda mano se abre con cualquier ficha.
    expect(legalMoves(next, 0)).toHaveLength(7);
  });

  it('capicúa: la última ficha sirve para las dos puntas, no es doble y las puntas son distintas', () => {
    const rest: [number, number][][] = [[[0, 1]], [[0, 1]], [[0, 1]]];
    const end = (last: [number, number], line: [number, number][]) => must(play(table([[last], ...rest], line), 0, { tile: t(...last), end: 'left' }));
    expect(end([5, 2], [[5, 4], [4, 2]])).toMatchObject({ end: { capicua: true }, points: [3 + BONUS, 0] });
    expect(end([5, 3], [[5, 4], [4, 5]])).toMatchObject({ end: { capicua: false }, points: [3, 0] });
    expect(end([5, 5], [[5, 4], [4, 5]])).toMatchObject({ end: { capicua: false } });
    expect(end([5, 3], [[5, 4], [4, 2]])).toMatchObject({ end: { capicua: false } });
  });

  it('tranque: se comparan quien trancó y quien está a su derecha; el empate es de quien trancó', () => {
    // El 5-0 deja un cinco en cada punta con las siete fichas del cinco en la mesa.
    const line: [number, number][] = [[5, 1], [1, 2], [2, 5], [5, 5], [5, 3], [3, 4], [4, 5], [5, 6], [6, 0]];
    const blocked = (mine: [number, number], right: [number, number]) =>
      must(play(table([[[0, 5], mine], [right], [[6, 6]], [[0, 0]]], line), 0, { tile: t(0, 5), end: 'right' }));
    expect(blocked([1, 1], [2, 2])).toMatchObject({ end: { kind: 'tranque', winner: 0, points: 18 }, points: [18, 0] });
    // Cuenta solo la derecha: que el compañero tenga doce o la izquierda cero no cambia nada.
    expect(blocked([4, 4], [2, 2])).toMatchObject({ end: { kind: 'tranque', winner: 1, last: 0 }, points: [0, 24] });
    expect(blocked([1, 3], [2, 2])).toMatchObject({ end: { winner: 0 } });
  });

  it('paso corrido: los otros tres pasan y vuelve a jugar quien puso la ficha', () => {
    let m = table([[[5, 5], [5, 4]], [[1, 1], [0, 0]], [[2, 2], [0, 1]], [[3, 3], [0, 3]]], [[5, 6], [6, 5]].slice(0, 1) as [number, number][], {});
    m = { ...m, line: [{ tile: t(5, 5), left: 5, right: 5, seat: 0 }, { tile: t(5, 6), left: 5, right: 6, seat: 0 }], hands: [[t(4, 5), t(4, 4)], ...m.hands.slice(1)], turn: 1 };
    m = must(pass(must(pass(must(pass(m))))));
    expect(m.turn).toBe(0);
    expect(m.sheet).toEqual([{ hand: 2, team: 0, seat: 0, kind: 'paso-corrido', points: BONUS, counted: true }]);
    expect(m.points).toEqual([25, 0]);
  });

  it('pase de salida: pasa quien sigue y el compañero sí puede; si también pasa, no hay premio', () => {
    const open = (partner: [number, number]) => must(pass(must(play(table([[[6, 6], [6, 5]], [[1, 1]], [partner], [[6, 1]]], []), 0, { tile: DOUBLE_SIX, end: 'right' }))));
    expect(open([6, 2]).sheet.map((r) => [r.kind, r.team])).toEqual([['pase-de-salida', 0]]);
    expect(open([2, 2]).sheet).toEqual([]);
  });

  it('un premio nunca gana la partida, y sin premios no se anotan', () => {
    const line: [number, number][] = [[5, 4], [4, 2]];
    const hands: [number, number][][] = [[[5, 2]], [[0, 1]], [[0, 1]], [[0, 1]]];
    const end = (change: Partial<Match>) => must(play(table(hands, line, change), 0, { tile: t(5, 2), end: 'left' }));
    expect(end({ points: [180, 0] })).toMatchObject({ points: [183, 0], winner: null, sheet: [{ kind: 'domino', counted: true }, { kind: 'capicua', counted: false }] });
    expect(end({ points: [197, 0] })).toMatchObject({ points: [200, 0], winner: 0 });
    expect(end({ bonuses: false }).points).toEqual([3, 0]);
  });

  it('la vista no enseña fichas ajenas hasta que acaba la mano', () => {
    const view = viewFrom(base, 1);
    expect(view.mine).toEqual(base.hands[1]);
    expect(view.reveal).toBeNull();
    expect(Object.keys(view)).not.toContain('hands');
    expect(Object.keys(view)).not.toContain('lacks');
  });

  it('miles de manos entre máquinas terminan bien y cuadran las cuentas', () => {
    const kinds = new Set<string>();
    for (let i = 0; i < 300; i++) {
      let m = createMatch(`p${i}`, { goal: i % 2 ? 100 : 200, bonuses: true });
      for (let guard = 0; m.winner === null; guard++) {
        expect(guard).toBeLessThan(5000);
        const { step } = m;
        m = m.end ? nextHand(m, `p${i}`) : autoPlay(m);
        expect(m.step).toBe(step + 1);
        if (!m.end) expect(new Set([...m.hands.flat(), ...m.line.map((p) => p.tile)]).size).toBe(28);
        m.line.slice(1).forEach((p, n) => expect(p.left).toBe(m.line[n]?.right));
      }
      m.sheet.forEach((r) => kinds.add(r.kind));
      for (const team of [0, 1] as const) expect(m.sheet.filter((r) => r.team === team && r.counted).reduce((n, r) => n + r.points, 0)).toBe(m.points[team]);
      expect(m.points[m.winner]).toBeGreaterThanOrEqual(m.goal);
      expect(m.sheet.at(-1)?.kind).toMatch(/domino|tranque/);
    }
    expect([...kinds].sort()).toEqual(['capicua', 'domino', 'pase-de-salida', 'paso-corrido', 'tranque']);
  });

  it('la máquina juega mejor que el azar y no mira las fichas de los demás', () => {
    const rng = createRng('azar');
    let wins = 0;
    for (let i = 0; i < 400; i++) {
      let m = createMatch(`v${i}`, { goal: 100, bonuses: true });
      const smart = i % 2 === 0 ? 0 : 1;
      while (m.winner === null) {
        const moves: Move[] = legalMoves(m, m.turn);
        if (m.end) m = nextHand(m, `v${i}`);
        else if (teamOf(m.turn) === smart || moves.length === 0) m = autoPlay(m);
        else m = play(m, m.turn, moves[rng.int(moves.length)] as Move) ?? m;
      }
      if (m.winner === smart) wins++;
    }
    expect(wins).toBeGreaterThan(230);
    // Con otras fichas en las demás manos, la decisión es la misma.
    let m = autoPlay(base);
    for (let i = 0; i < 6 && !m.end; i++) {
      const { turn, hands } = m;
      const others = SEATS.filter((s) => s !== turn);
      const pool = createRng(`x${i}`).shuffle(others.flatMap((s) => hands[s] ?? []));
      const swapped = hands.map((h, s) => (s === turn ? h : pool.splice(0, h.length)));
      expect(chooseMove({ ...m, hands: swapped }, turn)).toEqual(chooseMove(m, turn));
      m = autoPlay(m);
    }
  });

  it('las tres formas de emparejar a cuatro personas', () => {
    expect(PARTNERS.map(seating)).toEqual([[0, 2, 1, 3], [0, 1, 2, 3], [0, 1, 3, 2]]);
    expect(pipsOf([DOUBLE_SIX, t(0, 0)])).toBe(12);
  });
});
