import { autoPlay, createMatch, DOMINO_MODES, isDouble, legalMoves, nextHand, RULES } from '@sopa/domino-engine';
import { beforeEach, expect, it } from 'vitest';
import { BACHATAS, positionAt } from '../../apps/web/src/features/domino/bachatas';
import { layoutChain } from '../../apps/web/src/features/domino/layout';
import { isWaiting, SOLO_SEAT, useDomino } from '../../apps/web/src/stores/domino';
import { useDominoStats } from '../../apps/web/src/stores/stats';

beforeEach(() => localStorage.clear());

it('las fichas no se pisan en ningún modo, no se salen a lo ancho y no se mueven al poner otra', () => {
  // Se juntan los fallos y se comprueba una vez al final: un `expect` por jugada tardaría demasiado.
  const failures: string[] = [];
  for (const mode of DOMINO_MODES) {
    const { fives } = RULES[mode];
    // Las mismas medidas que usa la mesa en vertical y en horizontal.
    for (const [width, height] of (fives ? [[12, 18], [26, 10]] : [[12, 14], [22, 7.5]]) as [number, number][]) {
      for (let i = 0; i < 70; i++) {
        const seed = `l${i}`;
        let m = createMatch(seed, { mode, goal: 200, bonuses: true });
        let before = new Map<number, string>();
        for (let n = 0; n < 120; n++) {
          const { spinner } = m;
          if (m.end) {
            m = nextHand(m, seed);
            before = new Map();
            if (m.winner !== null) break;
          } else m = autoPlay(m);
          // En el americano, el primer doble pasa a ser el centro: ahí sí se recoloca todo.
          if (m.spinner !== spinner) before = new Map();
          const spots = layoutChain(m, width, height);
          const problems: string[] = [];
          if (spots.length !== m.line.length + m.up.length + m.down.length) problems.push('faltan fichas');
          const cells = new Set<number>();
          for (const s of spots) {
            const [w, h] = s.vertical ? [1, 2] : [2, 1];
            if (!fives && Math.max(-s.x, s.x + w) > width / 2) problems.push(`se sale ${s.placed.tile}`);
            // Rejilla de medio en medio: ninguna casilla se repite.
            for (let x = s.x; x < s.x + w; x += 0.5) for (let y = s.y; y < s.y + h; y += 0.5) {
              const cell = x * 1000 + y;
              if (cells.has(cell)) problems.push(`se pisa ${s.placed.tile}`);
              cells.add(cell);
            }
          }
          const now = new Map(spots.map((s) => [s.placed.tile, `${s.x},${s.y},${s.vertical}`]));
          for (const [tile, spot] of before) if (now.get(tile) !== spot) problems.push(`se movió ${tile}`);
          if (problems.length > 0) failures.push(`${mode} ${seed} a ${width}: ${problems.join(', ')}`);
          before = now;
        }
      }
    }
  }
  expect(failures).toEqual([]);
});

it('al doblar no quedan escalones: junto a un doble siempre se sale por su punta o por su centro', () => {
  const problems: string[] = [];
  let corners = 0;
  for (let i = 0; i < 300; i++) {
    let m = createMatch(`d${i}`, { mode: 'todos', goal: 200, bonuses: true });
    while (!m.end) m = autoPlay(m);
    for (const width of [12, 22]) {
      const spots = layoutChain(m, width, 14);
      spots.slice(1).forEach((b, k) => {
        const a = spots[k];
        if (!a) return;
        const center = (s: typeof a): [number, number] => [s.x + (s.vertical ? 0.5 : 1), s.y + (s.vertical ? 1 : 0.5)];
        const [[ax, ay], [bx, by]] = [center(a), center(b)];
        const pair = isDouble(a.placed.tile) || isDouble(b.placed.tile);
        if (a.vertical === b.vertical || pair) {
          if (pair && a.vertical === b.vertical) corners++;
          // Alineadas en una fila o en una columna, sin desfase.
          if (ax !== bx && ay !== by) problems.push(`d${i} a ${width}: ${a.placed.tile} y ${b.placed.tile}`);
        }
      });
    }
  }
  expect(problems).toEqual([]);
  expect(corners).toBeGreaterThan(50);
});

it('en la cruz, cada ficha toca a la anterior con el mismo número', () => {
  let crosses = 0;
  for (let i = 0; i < 60; i++) {
    let m = createMatch(`c${i}`, { mode: 'americano', goal: 150, bonuses: false });
    while (!m.end) m = autoPlay(m);
    if (m.up.length === 0 && m.down.length === 0) continue;
    crosses++;
    const spots = new Map(layoutChain(m, 26, 10).map((s) => [s.placed.tile, s]));
    /** Centros de las dos mitades, con su número. */
    const halves = (tile: number): { n: number; x: number; y: number }[] => {
      const s = spots.get(tile);
      if (!s) throw new Error();
      return s.faces.map((n, k) => ({ n, x: s.x + 0.5 + (s.vertical ? 0 : k), y: s.y + 0.5 + (s.vertical ? k : 0) }));
    };
    const center = m.spinner ?? -1;
    for (const row of [m.line.map((p) => p.tile), [center, ...m.up.map((p) => p.tile)], [center, ...m.down.map((p) => p.tile)]]) {
      row.slice(1).forEach((tile, k) => {
        // A lo sumo, una media ficha y la mitad de un doble atravesado entre las dos mitades que se tocan.
        const near = halves(row[k] ?? -1).some((a) => halves(tile).some((b) => a.n === b.n && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1.5));
        expect(near, `c${i}: ${tile} junto a ${row[k]}`).toBe(true);
      });
    }
  }
  expect(crosses).toBeGreaterThan(20);
});

it('la música de la sala: a la misma hora, la misma canción y el mismo segundo, y al acabar la lista vuelve a empezar', () => {
  const at = (track: number, seconds: number) => positionAt({ track, startedAt: 1000 }, 1000 + seconds * 1000);
  const [first, second] = BACHATAS;
  const total = BACHATAS.reduce((sum, b) => sum + b.seconds, 0);
  if (!first || !second) throw new Error();
  expect(at(0, -3)).toEqual({ index: 0, second: 0 });
  expect(at(0, first.seconds - 1)).toEqual({ index: 0, second: first.seconds - 1 });
  expect(at(0, first.seconds + 5)).toEqual({ index: 1, second: 5 });
  expect(at(BACHATAS.length - 1, (BACHATAS.at(-1)?.seconds ?? 0) + 7)).toEqual({ index: 0, second: 7 });
  expect(at(3, total * 2 + 4)).toEqual({ index: 3, second: 4 });
  expect(new Set(BACHATAS.map((b) => b.id)).size).toBe(BACHATAS.length);
  // Un recorte de medio minuto no es una canción.
  expect(Math.min(...BACHATAS.map((b) => b.seconds))).toBeGreaterThan(150);
});

it('una partida guardada antes de los modos se puede continuar', async () => {
  const { mode, pozo, drawn, opener, spinner, up, down, ...match } = createMatch('v', { mode: 'parejas', goal: 100, bonuses: true });
  localStorage.setItem('domino:solitario', JSON.stringify({ version: 1, state: { prefs: { goal: 100, bonuses: false }, game: { id: 'v', match, limitMs: null, startsAt: 0, playedMs: 5, resumedAt: null }, outcome: null } }));
  await useDomino.persist.rehydrate();
  expect(useDomino.getState().prefs).toEqual({ mode: 'parejas', goal: 100, bonuses: false, pace: 'normal', theme: 'colmado' });
  expect(useDomino.getState().game?.match).toEqual({ ...match, mode, pozo, drawn, opener, spinner, up, down });
});

it('cada modo guarda su récord aparte', () => {
  const s = useDomino.getState;
  s().setPrefs({ mode: 'americano' });
  for (const mode of DOMINO_MODES) {
    s().setPrefs({ mode });
    expect(s().prefs.goal).toBe(RULES[mode].goal);
    s().start();
    s().finish();
    expect(s().outcome).toMatchObject({ mode, winner: null, result: { completed: false } });
  }
  expect(new Set(useDominoStats.getState().history.map((h) => h.recordKey)).size).toBe(DOMINO_MODES.length);
});

it('partida individual completa: espera a la persona, guarda el resultado y el récord', () => {
  const s = useDomino.getState;
  s().setPrefs({ mode: 'parejas', goal: 100, bonuses: true });
  let won = false;
  for (let game = 0; game < 40 && !won; game++) {
    s().start();
    for (let guard = 0; guard < 3000; guard++) {
      const match = s().game?.match;
      if (!match) break;
      if (match.end) s().next();
      else if (isWaiting(match)) {
        s().advance();
        expect(s().game?.match).toBe(match);
        const [move] = legalMoves(match, SOLO_SEAT);
        if (move) s().play(move);
      } else s().advance();
    }
    const { outcome } = s();
    expect(s().game).toBeNull();
    expect(outcome?.points[outcome.result.completed ? 0 : 1]).toBeGreaterThanOrEqual(100);
    won = outcome?.result.completed === true;
    if (won) expect(outcome?.isRecord).toBe(true);
  }
  expect(won).toBe(true);
  expect(Object.keys(useDominoStats.getState().records)).toEqual(['100']);
});
