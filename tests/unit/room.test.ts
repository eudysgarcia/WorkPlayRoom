import { boardProblems, difficultySpread } from '@sopa/engine';
import type { Board } from '@sopa/engine';
import type { SudokuBoard } from '@sopa/sudoku-engine';
import { describe, expect, it } from 'vitest';
import { rankPlayers } from '../../apps/backend/src/rooms/ranking';
import { createRoomState, Room, RoomError } from '../../apps/backend/src/rooms/room';
import type { Effect } from '../../apps/backend/src/rooms/room';
import type { RoomSettings } from '../../apps/backend/src/rooms/settings';
import { canTransition, isBingo, isCrossword, isSudoku, transition, upgradeState } from '../../apps/backend/src/rooms/state';
import type { PlayerState, RoomState } from '../../apps/backend/src/rooms/state';
import { TokenBucket } from '../../apps/backend/src/rooms/token-bucket';
import { ROOM_STATUSES, roomConfigSchema } from '@sopa/shared';
import type { RoomConfig, SuquikaRoomConfig } from '@sopa/shared';
import { roomConfig } from '../multiplayer/harness';

const SETTINGS: RoomSettings = {
  countdownMs: 4000, reconnectGraceMs: 60_000, lobbyIdleMs: 600_000, finishedTtlMs: 900_000, raceLimitMs: 1_200_000,
  fairnessTolerance: 0.06, scoreDurationOverrideMs: null,
};
const profile = (id: string) => ({ id, nickname: id, avatar: 0 });

function setup(ids = ['a', 'b', 'c'], config: RoomConfig = roomConfig()) {
  let n = 0;
  const room = new Room(createRoomState('ABCDEF', { name: 'Sala', config }, profile(ids[0] ?? 'a'), 0), {}, SETTINGS, () => `id${n++}`);
  ids.forEach((id) => room.join(profile(id), 0));
  ids.slice(1).forEach((id) => room.setReady(id, true));
  return room;
}
const sopa = (room: Room, id: string): Board => {
  const board = room.boards[id];
  if (!board || isSudoku(board) || isCrossword(board) || isBingo(board)) throw new Error('sin tablero de Sopa Boba');
  return board;
};
const sudoku = (room: Room, id: string): SudokuBoard => {
  const board = room.boards[id];
  if (!board || !isSudoku(board)) throw new Error('sin sudoku');
  return board;
};
const play = (room: Room, id: string, now: number, count = Infinity): void => {
  for (const p of sopa(room, id).placements.slice(0, count)) room.select(id, { selectionId: 1, start: p.start, end: p.end }, now);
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
    expect(countdown).not.toContain(sopa(room, 'a').rows[0]);
    room.tick(4000);
    const sends = room.takeEffects().filter((e): e is Extract<Effect, { kind: 'send' }> => e.kind === 'send');
    for (const [me, rival] of [['a', 'b'], ['b', 'a']] as const) {
      const seen = JSON.stringify(sends.filter((e) => e.to === me || e.to === 'all'));
      expect(seen).toContain(sopa(room, me).rows[0]);
      expect(seen).not.toContain(sopa(room, rival).rows[0]);
      expect(seen).not.toContain('placements');
      expect(seen).not.toContain(room.state.game?.seed);
    }
  });
  it('reparte tableros equilibrados', () => {
    const room = setup(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    room.start('a', 0);
    const boards = Object.keys(room.boards).map((id) => sopa(room, id));
    expect(boards).toHaveLength(8);
    expect(difficultySpread(boards)).toBeLessThanOrEqual(0.06);
    boards.forEach((b) => expect(boardProblems(b, roomConfig().directions)).toEqual([]));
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

describe('Suquika en sala', () => {
  const config = (mode: 'race' | 'score' = 'race'): RoomConfig => ({ game: 'suquika', difficulty: 'facil', mode, durationSec: 300, lives: true, maxPlayers: 8 });
  const started = (ids: string[], mode?: 'race' | 'score') => {
    const room = setup(ids, config(mode));
    room.start('a', 0);
    room.tick(4000);
    room.takeEffects();
    return room;
  };
  const open = (room: Room, id: string) => [...sudoku(room, id).puzzle].flatMap((d, cell) => (d === '0' ? [{ cell, digit: Number(sudoku(room, id).solution[cell]) }] : []));
  const solve = (room: Room, id: string, now: number, count = Infinity) => open(room, id).slice(0, count).forEach((m) => room.place(id, m, now));
  const replies = (room: Room) => room.takeEffects().flatMap((e) => (e.kind === 'send' && e.event.type === 'game:placed' ? [e.event.payload.outcome] : []));

  const fail = (room: Room, id: string, now: number, times: number) =>
    open(room, id).slice(-times).forEach((m) => room.place(id, { cell: m.cell, digit: (m.digit % 9) + 1 }, now));

  it('todos reciben el mismo sudoku y nadie, la solución', () => {
    const room = setup(['a', 'b'], config());
    room.start('a', 0);
    room.tick(4000);
    const sent = JSON.stringify(room.takeEffects());
    expect(sent).toContain(sudoku(room, 'a').puzzle);
    expect(sent).not.toContain(sudoku(room, 'a').solution);
    expect(sent).not.toMatch(/solution|techniques|seed/);
    expect(sudoku(room, 'a').puzzle).toBe(sudoku(room, 'b').puzzle);
    expect(room.state.game?.endsAt).toBe(4000 + 3 * SETTINGS.raceLimitMs);
  });
  it('tres oportunidades: repetir el mismo error no gasta otra y las pistas no se tocan', () => {
    const room = started(['a', 'b', 'c']);
    const [first, second, third] = open(room, 'a');
    if (!first || !second || !third) throw new Error();
    const bad = (m: { cell: number; digit: number }, by = 1) => ({ cell: m.cell, digit: ((m.digit + by - 1) % 9) + 1 });
    room.place('a', bad(first), 5000);
    room.place('a', bad(first), 5001);
    room.place('a', first, 5002);
    room.place('a', bad(first), 5003); // ya resuelta
    room.place('a', { cell: sudoku(room, 'a').puzzle.search(/[1-9]/), digit: 1 }, 5004);
    room.place('a', bad(second), 5005);
    expect(room.state.players[0]?.status).toBe('active');
    room.place('a', bad(second, 2), 5006);
    room.place('a', third, 5007);
    expect(replies(room)).toEqual(['wrong', 'ignored', 'correct', 'ignored', 'ignored', 'wrong', 'wrong', 'ignored']);
    expect(room.state.players[0]).toMatchObject({ score: 10, status: 'out' });
    expect(room.state.status).toBe('PLAYING'); // quedan dos
  });
  it('sin vidas, los errores se cuentan pero nadie queda fuera', () => {
    const room = setup(['a', 'b'], { ...config(), lives: false } as RoomConfig);
    room.start('a', 0);
    room.tick(4000);
    fail(room, 'a', 5000, 6);
    expect(room.state.players[0]).toMatchObject({ status: 'active', missed: { length: 6 } });
    solve(room, 'a', 6000);
    expect(room.state.results?.rows.map((r) => [r.playerId, r.position, r.completed, r.out])).toEqual([['a', 1, true, false], ['b', 2, false, false]]);
  });
  it('las salas de antes de poder elegir conservan las tres vidas', () => {
    const { lives, ...old } = config() as SuquikaRoomConfig;
    expect(lives).toBe(true);
    expect(roomConfigSchema.parse(old)).toMatchObject({ game: 'suquika', lives: true });
  });
  it('duelo: si el rival agota sus errores, gana quien sigue en pie', () => {
    const room = started(['a', 'b']);
    solve(room, 'a', 5000, 20);
    fail(room, 'a', 6000, 3);
    expect(room.state.status).toBe('FINISHED');
    expect(room.state.results?.rows.map((r) => [r.playerId, r.position, r.out])).toEqual([['b', 1, false], ['a', 2, true]]);
  });
  it('por puntos, quien queda en pie sigue sumando y los puntos ajenos valen', () => {
    const room = started(['a', 'b'], 'score');
    solve(room, 'a', 5000, 5);
    fail(room, 'a', 6000, 3);
    expect(room.state.status).toBe('PLAYING');
    solve(room, 'b', 7000, 2);
    room.tick(4000 + 300_000);
    expect(room.state.results?.rows.map((r) => [r.playerId, r.score])).toEqual([['a', 50], ['b', 20]]);
  });
  it('si todos agotan sus errores, acaba', () => {
    const room = started(['a', 'b'], 'score');
    fail(room, 'a', 5000, 3);
    fail(room, 'b', 5000, 3);
    expect(room.state.results?.rows.every((r) => r.out)).toBe(true);
  });
  it.each(['race', 'score'] as const)('clasifica y acaba cuando solo falta una persona (%s)', (mode) => {
    const room = started(['a', 'b', 'c'], mode);
    solve(room, 'c', 5000, 3);
    solve(room, 'b', 6000);
    expect(room.state.status).toBe('PLAYING');
    solve(room, 'a', 7000);
    expect(room.state.status).toBe('FINISHED');
    expect(room.state.results?.rows.map((r) => [r.playerId, r.position, r.completed, r.found])).toEqual([['b', 1, true, 39], ['a', 2, true, 39], ['c', 3, false, 3]]);
  });
  it('los mensajes de un juego no afectan al otro', () => {
    const room = started(['a', 'b']);
    room.select('a', { selectionId: 1, start: { row: 0, col: 0 }, end: { row: 0, col: 3 } }, 5000);
    const other = setup(['a', 'b']);
    other.start('a', 0);
    other.tick(4000);
    other.place('a', { cell: 0, digit: 1 }, 5000);
    expect(replies(other)).toEqual(['ignored']);
    expect([room, other].map((r) => r.view().players[0]?.found)).toEqual([0, 0]);
  });
});

it('recupera una sala guardada antes de que hubiera varios juegos', () => {
  const room = setup(['a', 'b']);
  room.start('a', 0);
  room.tick(4000);
  const old = JSON.parse(JSON.stringify(room.state)) as { config: { game?: string }; game: { total?: number }; players: { placed?: unknown; missed?: unknown }[] };
  delete old.config.game;
  delete old.game.total;
  old.players.forEach((p) => { delete p.placed; delete p.missed; });
  const back = new Room(upgradeState(old as unknown as RoomState), room.boards, SETTINGS, () => 'x');
  expect(back.state).toEqual(room.state);
  play(back, 'a', 5000);
  expect(back.state.status).toBe('FINISHED');
});

describe('clasificación', () => {
  const p = (id: string, over: Partial<PlayerState>): PlayerState => ({
    id, nickname: id, avatar: 0, ready: false, connected: true, disconnectedAt: null, status: 'active', found: [], placed: [], missed: [], solved: [], valid: 0, score: 0,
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
