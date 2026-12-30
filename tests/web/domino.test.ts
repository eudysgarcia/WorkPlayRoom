import { autoPlay, createMatch, legalMoves, nextHand } from '@sopa/domino-engine';
import { beforeEach, expect, it } from 'vitest';
import { layoutLine } from '../../apps/web/src/features/domino/layout';
import { isWaiting, SOLO_SEAT, useDomino } from '../../apps/web/src/stores/domino';
import { useDominoStats } from '../../apps/web/src/stores/stats';

beforeEach(() => localStorage.clear());

it('las fichas caben en la mesa, no se pisan y no se mueven al poner otra', () => {
  for (const width of [12, 22]) {
    for (let i = 0; i < 250; i++) {
      const seed = `l${i}`;
      let m = createMatch(seed, { goal: 200, bonuses: true });
      let before = new Map<number, string>();
      for (let n = 0; n < 120; n++) {
        if (m.end) {
          m = nextHand(m, seed);
          before = new Map();
          if (m.winner !== null) break;
        } else m = autoPlay(m);
        const spots = layoutLine(m.line, m.origin, width);
        expect(spots.map((s) => s.placed)).toEqual(m.line);
        // Se cuentan los fallos y se comprueba una vez por mesa: un `expect` por casilla tardaría demasiado.
        const problems: string[] = [];
        const cells = new Set<string>();
        for (const s of spots) {
          const [w, h] = s.vertical ? [1, 2] : [2, 1];
          if (Math.max(-s.x, s.x + w) > width / 2) problems.push(`se sale ${s.placed.tile}`);
          // Rejilla de medio en medio: ninguna casilla se repite.
          for (let x = s.x; x < s.x + w; x += 0.5) for (let y = s.y; y < s.y + h; y += 0.5) {
            if (cells.has(`${x},${y}`)) problems.push(`se pisa ${s.placed.tile}`);
            cells.add(`${x},${y}`);
          }
        }
        const now = new Map(spots.map((s) => [s.placed.tile, `${s.x},${s.y},${s.vertical}`]));
        for (const [tile, spot] of before) if (now.get(tile) !== spot) problems.push(`se movió ${tile}`);
        expect(problems, `${seed} a ${width}`).toEqual([]);
        before = now;
      }
    }
  }
});

it('partida individual completa: espera a la persona, guarda el resultado y el récord', () => {
  const s = useDomino.getState;
  s().setPrefs({ goal: 100 });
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
