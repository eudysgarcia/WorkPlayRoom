import { boardProblems, difficultySpread } from '@sopa/engine';
import { describe, expect, it } from 'vitest';
import { rankPlayers } from '../../apps/backend/src/rooms/ranking';
import { createRoomState, Room, RoomError } from '../../apps/backend/src/rooms/room';
import type { Effect } from '../../apps/backend/src/rooms/room';
import type { RoomSettings } from '../../apps/backend/src/rooms/settings';
import { canTransition, transition } from '../../apps/backend/src/rooms/state';
import type { PlayerState } from '../../apps/backend/src/rooms/state';
import { TokenBucket } from '../../apps/backend/src/rooms/token-bucket';
import { ROOM_STATUSES } from '@sopa/shared';
import { roomConfig } from '../multiplayer/harness';

const SETTINGS: RoomSettings = {
  countdownMs: 4000, reconnectGraceMs: 60_000, lobbyIdleMs: 600_000, finishedTtlMs: 900_000, raceLimitMs: 1_200_000,
  fairnessTolerance: 0.06, scoreDurationOverrideMs: null,
};
const profile = (id: string) => ({ id, nickname: id, avatar: 0 });

function setup(ids = ['a', 'b', 'c'], config = roomConfig()) {
  let n = 0;
  const room = new Room(createRoomState('ABCDEF', { name: 'Sala', config }, profile(ids[0] ?? 'a'), 0), {}, SETTINGS, () => `id${n++}`);
  ids.forEach((id) => room.join(profile(id), 0));
  ids.slice(1).forEach((id) => room.setReady(id, true));
  return room;
}
const play = (room: Room, id: string, now: number, count = Infinity): void => {
  for (const p of (room.boards[id]?.placements ?? []).slice(0, count)) room.select(id, { selectionId: 1, start: p.start, end: p.end }, now);
};
const code = (fn: () => void): string => {
  try { fn(); } catch (e) { if (e instanceof RoomError) return e.code; throw e; }
  return 'sin error';
};

describe('máquina de estados', () => {
  it('solo admite las transiciones definidas', () => {
    const allowed = ROOM_STATUSES.flatMap((from) => ROOM_STATUSES.filter((to) => canTransition(from, to)).map((to) => `${from}>${to}`));
    expect(allowed).toEqual([
      'WAITING>READY', 'WAITING>CANCELLED', 'READY>WAITING', 'READY>COUNTDOWN', 'READY>CANCELLED', 'COUNTDOWN>WAITING',
      'COUNTDOWN>PLAYING', 'COUNTDOWN>CANCELLED', 'PLAYING>FINISHED', 'PLAYING>CANCELLED', 'FINISHED>WAITING', 'FINISHED>CANCELLED',
    ]);
    const { state } = setup();
    expect(() => transition(state, 'FINISHED')).toThrow();
  });
  it('recorre una partida completa', () => {
    const room = setup();
    expect(room.state.status).toBe('READY');
    room.start('a', 1000);
    expect(room.state.status).toBe('COUNTDOWN');
    expect(room.nextDeadline()).toBe(5000);
    room.tick(4999);
    expect(room.state.status).toBe('COUNTDOWN');
    room.tick(5003);
    expect(room.state.status).toBe('PLAYING');
    expect(room.state.game).toMatchObject({ startedAt: 5003, endsAt: 1_205_003 });
    play(room, 'b', 10_003);
    expect(room.state.status).toBe('PLAYING');
    play(room, 'c', 15_003, 2);
    play(room, 'a', 20_003);
    // Solo faltaba c: la partida se cierra sin esperarle.
    expect(room.state.status).toBe('FINISHED');
    expect(room.state.results?.reason).toBe('completed');
    expect(room.state.results?.rows.map((r) => [r.playerId, r.position, r.completed])).toEqual([['b', 1, true], ['a', 2, true], ['c', 3, false]]);
    room.tick(20_003 + 900_000);
    expect(room.state.status).toBe('CANCELLED');
  });
  it('no filtra la solución ni los tableros ajenos', () => {
    const room = setup(['a', 'b']);
    room.start('a', 0);
    const countdown = JSON.stringify(room.takeEffects());
    expect(countdown).not.toContain(room.boards['a']?.rows[0]);
    room.tick(4000);
    const sends = room.takeEffects().filter((e): e is Extract<Effect, { kind: 'send' }> => e.kind === 'send');
    for (const [me, rival] of [['a', 'b'], ['b', 'a']] as const) {
      const seen = JSON.stringify(sends.filter((e) => e.to === me || e.to === 'all'));
      expect(seen).toContain(room.boards[me]?.rows[0]);
      expect(seen).not.toContain(room.boards[rival]?.rows[0]);
      expect(seen).not.toContain('placements');
      expect(seen).not.toContain(room.state.game?.seed);
    }
  });
  it('reparte tableros equilibrados', () => {
    const room = setup(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    room.start('a', 0);
    const boards = Object.values(room.boards);
    expect(boards).toHaveLength(8);
    expect(difficultySpread(boards)).toBeLessThanOrEqual(0.06);
    boards.forEach((b) => expect(boardProblems(b, room.state.config.directions)).toEqual([]));
  });
});

describe('desconexiones', () => {
  it('60 s de margen exactos en partida', () => {
    const room = setup();
    room.start('a', 0);
    room.tick(4000);
    room.disconnect('b', 10_000);
    room.tick(69_999);
    expect(room.state.players[1]?.status).toBe('active');
    room.join(profile('b'), 69_999);
    room.disconnect('b', 70_000);
    room.tick(130_000);
    expect(room.state.players[1]?.status).toBe('abandoned');
    expect(code(() => room.join(profile('b'), 130_001))).toBe('GAME_IN_PROGRESS');
  });
  it('quien completó y se desconecta conserva su resultado', () => {
    const room = setup();
    room.start('a', 0);
    room.tick(4000);
    play(room, 'b', 5000);
    room.disconnect('b', 6000);
    room.tick(70_000);
    play(room, 'a', 80_000);
    expect(room.state.results?.rows[0]).toMatchObject({ playerId: 'b', position: 1, abandoned: false });
  });
  it('cancela la cuenta atrás si no quedan dos', () => {
    const room = setup(['a', 'b']);
    room.start('a', 0);
    room.leave('b', 100);
    expect(room.state.status).toBe('WAITING');
  });
  it('en la sala, el anfitrión ausente cede el mando al vencer el margen', () => {
    const room = setup();
    room.disconnect('a', 0);
    expect(room.state.status).toBe('WAITING');
    room.tick(60_000);
    expect(room.state.hostId).toBe('b');
    expect(room.state.players).toHaveLength(2);
  });
  it('una sala vacía admite a quien llegue y lo nombra anfitrión', () => {
    const room = setup(['a']);
    room.leave('a', 0);
    expect(room.nextDeadline()).toBe(600_000);
    room.join(profile('z'), 1000);
    expect(room.state.hostId).toBe('z');
  });
  it('la hora límite prevalece aunque la alarma llegue tarde', () => {
    const room = setup(['a', 'b'], roomConfig({ mode: 'score' }));
    room.start('a', 0);
    room.tick(4000);
    play(room, 'a', 5000, 2);
    room.disconnect('a', 183_000);
    room.tick(400_000);
    expect(room.state.results).toMatchObject({ reason: 'time', finishedAt: 184_000 });
    expect(room.state.results?.rows[0]).toMatchObject({ playerId: 'a', abandoned: false });
  });
});

describe('cuando solo falta una persona', () => {
  const started = (ids: string[], mode: 'race' | 'score' = 'race') => {
    const room = setup(ids, roomConfig({ mode }));
    room.start('a', 0);
    room.tick(4000);
    return room;
  };
  const table = (room: Room) => room.state.results?.rows.map((r) => `${r.position}:${r.playerId}`);

  it.each(['race', 'score'] as const)('acaba y queda en último lugar (%s)', (mode) => {
    const room = started(['a', 'b', 'c', 'd'], mode);
    play(room, 'd', 5000, 4);
    play(room, 'c', 6000);
    play(room, 'a', 7000);
    expect(room.state.status).toBe('PLAYING');
    play(room, 'b', 8000);
    expect(room.state.status).toBe('FINISHED');
    expect(table(room)).toEqual(['1:c', '2:a', '3:b', '4:d']);
  });
  it('entre dos, acaba en cuanto una completa', () => {
    const room = started(['a', 'b']);
    play(room, 'b', 5000);
    expect(table(room)).toEqual(['1:b', '2:a']);
  });
  it('también acaba si la penúltima persona se va', () => {
    const room = started(['a', 'b', 'c']);
    play(room, 'a', 5000);
    room.leave('b', 6000);
    expect(room.state.status).toBe('FINISHED');
    expect(table(room)).toEqual(['1:a', '2:c', '3:b']);
  });
  it('si nadie ha terminado, quien queda sigue jugando', () => {
    const room = started(['a', 'b', 'c']);
    room.leave('b', 5000);
    room.leave('c', 6000);
    expect(room.state.status).toBe('PLAYING');
    play(room, 'a', 7000);
    expect(room.state.status).toBe('FINISHED');
  });
});

describe('clasificación', () => {
  const p = (id: string, over: Partial<PlayerState>): PlayerState => ({
    id, nickname: id, avatar: 0, ready: false, connected: true, disconnectedAt: null, status: 'active', found: [], score: 0,
    lastFoundMs: 0, finishedMs: null, wantsRematch: false, ...over,
  });
  it('puntuación: puntos, luego rapidez, luego empate', () => {
    const rows = rankPlayers([
      p('lento', { score: 50, lastFoundMs: 900 }), p('x', { score: 50, lastFoundMs: 500 }), p('y', { score: 50, lastFoundMs: 500 }),
      p('ido', { score: 90, status: 'abandoned' }), p('top', { score: 60, lastFoundMs: 999 }),
    ], 'score', 5, 1000);
    expect(rows.map((r) => `${r.position}:${r.playerId}`)).toEqual(['1:top', '2:x', '2:y', '4:lento', '5:ido']);
  });
});

it('el cubo de fichas limita y se recupera', () => {
  const bucket = new TokenBucket(2, 1, 0);
  expect([bucket.take(0), bucket.take(0), bucket.take(0), bucket.take(1000), bucket.take(1000)]).toEqual([true, true, false, true, false]);
});
