import {
  BALLS, ballName, bestLine, BINGO_PATTERNS, cellsIn, columnOf, createCard, drawOrder, FREE_CELL, hasBingo, PATTERN_LINES, patternSize,
} from '@sopa/bingo-engine';
import type { BingoCard } from '@sopa/bingo-engine';
import { roomConfigSchema } from '@sopa/shared';
import type { BingoGameView, BingoRoomConfig } from '@sopa/shared';
import { describe, expect, it } from 'vitest';
import { FALSE_CALL_BALLS, FIRST_BALL_MS, LAST_CALL_MS } from '../../apps/backend/src/rooms/bingo-match';
import { createRoomState, Room } from '../../apps/backend/src/rooms/room';
import { isBingo } from '../../apps/backend/src/rooms/state';

describe('motor de Bingo', () => {
  it('cartones con cinco números distintos por columna, en su rango', () => {
    for (let s = 0; s < 200; s++) {
      const { card } = createCard(`c${s}`);
      expect(card).toHaveLength(25);
      expect(card[FREE_CELL]).toBe(0);
      expect(new Set(card).size).toBe(25);
      card.forEach((n, cell) => { if (cell !== FREE_CELL) expect(columnOf(n)).toBe(cell % 5); });
    }
    expect(createCard('a')).toEqual(createCard('a'));
    expect(createCard('a')).not.toEqual(createCard('b'));
  });
  it('salen las 75 bolas una sola vez', () => {
    expect([...drawOrder('x')].sort((a, b) => a - b)).toEqual(Array.from({ length: BALLS }, (_, i) => i + 1));
    expect([1, 15, 16, 45, 46, 75].map(ballName)).toEqual(['B 1', 'B 15', 'I 16', 'N 45', 'G 46', 'O 75']);
  });
  it('las figuras: doce líneas, y la libre siempre cuenta', () => {
    expect(BINGO_PATTERNS.map((p) => [PATTERN_LINES[p].length, patternSize(p)])).toEqual([[12, 5], [1, 4], [1, 9], [1, 25]]);
    expect(hasBingo('linea', [10, 11, 13, 14])).toBe(true);
    expect(hasBingo('linea', [0, 1, 2, 3])).toBe(false);
    expect(hasBingo('linea', [4, 8, 16, 20])).toBe(true);
    expect(hasBingo('esquinas', [0, 4, 20, 24])).toBe(true);
    expect(bestLine('equis', []).found).toBe(1);
    expect(hasBingo('lleno', Array.from({ length: 25 }, (_, i) => i).filter((i) => i !== FREE_CELL))).toBe(true);
  });
});

describe('Bingo en sala', () => {
  const config: BingoRoomConfig = { game: 'bingo', mode: 'race', pattern: 'linea', paceSec: 4, maxPlayers: 8 };
  const profile = (id: string) => ({ id, nickname: id, avatar: 0 });
  const settings = {
    countdownMs: 4000, reconnectGraceMs: 60_000, lobbyIdleMs: 600_000, finishedTtlMs: 900_000, raceLimitMs: 1000, fairnessTolerance: 0.06, scoreDurationOverrideMs: null,
  };
  const playing = (ids = ['a', 'b'], change: Partial<BingoRoomConfig> = {}): Room => {
    let n = 0;
    const room = new Room(createRoomState('ABCDEF', { name: 'Sala', config: { ...config, ...change } }, profile(ids[0] ?? 'a'), 0), {}, settings, () => `id${n++}`);
    ids.forEach((id) => room.join(profile(id), 0));
    ids.slice(1).forEach((id) => room.setReady(id, true));
    room.start('a', 0);
    room.tick(4000);
    return room;
  };
  const card = (room: Room, id: string): BingoCard => {
    const board = room.boards[id];
    if (!board || !isBingo(board)) throw new Error('sin cartón');
    return board;
  };
  const view = (room: Room, id: string): BingoGameView => {
    room.takeEffects();
    room.join(profile(id), 0);
    const game = room.takeEffects().flatMap((e) => (e.kind === 'send' && e.to === id && e.event.type === 'session:resume' ? [e.event.payload.game] : []))[0];
    if (game?.game !== 'bingo') throw new Error('sin partida');
    return game;
  };
  /** Deja salir bolas hasta que se cumpla la condición. */
  const drawUntil = (room: Room, done: () => boolean): number => {
    let now = 0;
    while (!done()) {
      now = room.nextDeadline() ?? 0;
      room.tick(now);
      if (room.state.status !== 'PLAYING') throw new Error('acabó antes');
    }
    return now;
  };
  const markAll = (room: Room, id: string, now: number): void => cellsIn(card(room, id), view(room, id).called).forEach((c) => room.markBall(id, c, now));

  it('mismas bolas, cartones distintos, y el orden no sale del servidor', () => {
    const room = playing(['a', 'b', 'c']);
    expect(new Set(['a', 'b', 'c'].map((id) => card(room, id).card.join())).size).toBe(3);
    expect(view(room, 'a').called).toEqual([]);
    expect(room.nextDeadline()).toBe(4000 + FIRST_BALL_MS);
    room.tick(4000 + FIRST_BALL_MS);
    expect(room.nextDeadline()).toBe(4000 + FIRST_BALL_MS + 4000);
    const order = room.state.game?.bingo?.order ?? [];
    expect(view(room, 'a').called).toEqual([order[0]]);
    expect(view(room, 'b').called).toEqual([order[0]]);
    room.tick(4000 + FIRST_BALL_MS + 4000);
    const sent = JSON.stringify(room.takeEffects().filter((e) => e.kind === 'send'));
    expect(sent).not.toContain('order');
    expect(sent).not.toContain(card(room, 'b').card.join().slice(0, 12) + ',"'); // sin mezclar cartones
    expect(view(room, 'a').card).toEqual(card(room, 'a').card);
  });

  it('solo se marca lo que ya salió, y cantar en falso cuesta dos bolas', () => {
    const room = playing();
    const now = drawUntil(room, () => cellsIn(card(room, 'a'), view(room, 'a').called).length > 0);
    const [hit = 0] = cellsIn(card(room, 'a'), view(room, 'a').called);
    const miss = card(room, 'a').card.findIndex((n) => n > 0 && !view(room, 'a').called.includes(n));
    for (const cell of [miss, FREE_CELL, hit, hit]) room.markBall('a', cell, now);
    expect(view(room, 'a').marked).toEqual([hit]);
    room.claimBingo('a', now);
    expect(room.state.status).toBe('PLAYING');
    expect(view(room, 'a').blockedFor).toBe(FALSE_CALL_BALLS);
    expect(view(room, 'b').blockedFor).toBe(0);
    room.tick(room.nextDeadline() ?? 0);
    expect(view(room, 'a').blockedFor).toBe(1);
    room.tick(room.nextDeadline() ?? 0);
    expect(view(room, 'a').blockedFor).toBe(0);
  });

  it('gana quien canta primero, no quien lo tenía antes', () => {
    const room = playing(['a', 'b', 'c']);
    const now = drawUntil(room, () => ['a', 'b'].every((id) => hasBingo('linea', cellsIn(card(room, id), view(room, id).called))));
    markAll(room, 'a', now);
    markAll(room, 'b', now);
    expect(room.state.status).toBe('PLAYING'); // tenerlo no basta
    room.claimBingo('b', now + 100);
    room.claimBingo('a', now + 101);
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { reason: 'completed', rows: [{ playerId: 'b', position: 1, completed: true, found: 5, total: 5 }, { playerId: 'a', position: 2, completed: false }, { playerId: 'c', position: 3 }] } });
  });

  it('conserva lo marcado al reconectarse', () => {
    const room = playing();
    const now = drawUntil(room, () => cellsIn(card(room, 'b'), view(room, 'b').called).length >= 2);
    markAll(room, 'b', now);
    const before = view(room, 'b').marked;
    room.disconnect('b', now);
    room.join(profile('b'), now + 500);
    expect(view(room, 'b').marked).toEqual(before);
    expect(before.length).toBeGreaterThanOrEqual(2);
  });

  it('si nadie canta acaba sola tras la última bola; y si solo queda una persona, también', () => {
    const room = playing(['a', 'b'], { pattern: 'lleno' });
    const last = drawUntil(room, () => view(room, 'a').called.length === BALLS);
    expect(room.nextDeadline()).toBe(last + LAST_CALL_MS);
    room.tick(last + LAST_CALL_MS);
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { reason: 'time' } });
    const left = playing();
    left.leave('b', 9000);
    expect(left.state).toMatchObject({ status: 'FINISHED', results: { rows: [{ playerId: 'a', position: 1 }, { abandoned: true }] } });
  });

  it('la configuración solo admite lo que ofrece la pantalla', () => {
    const ok = (change: object): boolean => roomConfigSchema.safeParse({ ...config, ...change }).success;
    expect([ok({}), ok({ paceSec: 1 }), ok({ pattern: 'otra' }), ok({ mode: 'score' })]).toEqual([true, false, false, false]);
  });
});
