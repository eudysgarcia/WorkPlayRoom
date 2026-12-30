import { chooseMove, DOMINO_MODES, legalMoves, mustDraw, RULES, sideOf } from '@sopa/domino-engine';
import type { Match, Seat } from '@sopa/domino-engine';
import { clientEventSchema, DOMINO_BOTS, roomConfigSchema } from '@sopa/shared';
import type { DominoGameView, DominoRoomConfig } from '@sopa/shared';
import { describe, expect, it } from 'vitest';
import { BOT_MS, DEAL_MS, DRAW_MS, HAND_END_MS, PASS_MS } from '../../apps/backend/src/rooms/domino-match';
import { createRoomState, MUSIC_LEAD_MS, Room } from '../../apps/backend/src/rooms/room';
import { upgradeState } from '../../apps/backend/src/rooms/state';
import type { DominoState, RoomState } from '../../apps/backend/src/rooms/state';

const config: DominoRoomConfig = { game: 'domino', mode: 'race', style: 'parejas', goal: 100, bonuses: true, turnSec: 30, partner: 2, maxPlayers: 4 };
const profile = (id: string) => ({ id, nickname: id.toUpperCase(), avatar: 0 });
const settings = { countdownMs: 4000, reconnectGraceMs: 60_000, lobbyIdleMs: 600_000, finishedTtlMs: 900_000, raceLimitMs: 1_200_000, fairnessTolerance: 0.06, scoreDurationOverrideMs: null };

function playing(ids: string[], change: Partial<DominoRoomConfig> = {}, seed = 'x'): Room {
  let n = 0;
  const room = new Room(createRoomState('ABCDEF', { name: 'Sala', config: { ...config, ...change } }, profile(ids[0] ?? 'a'), 0), {}, settings, () => `${seed}${n++}`);
  ids.forEach((id) => room.join(profile(id), 0));
  ids.slice(1).forEach((id) => room.setReady(id, true));
  room.start('a', 0);
  room.tick(4000);
  return room;
}
const domino = (room: Room): DominoState => {
  const state = room.state.game?.domino;
  if (!state) throw new Error('sin partida');
  return state;
};
const match = (room: Room): Match => domino(room).match;
const view = (room: Room, id: string): DominoGameView => {
  room.takeEffects();
  room.join(profile(id), 0);
  const game = room.takeEffects().flatMap((e) => (e.kind === 'send' && e.to === id && e.event.type === 'session:resume' ? [e.event.payload.game] : []))[0];
  if (game?.game !== 'domino') throw new Error('sin partida');
  return game;
};
/** Avanza al siguiente vencimiento; las personas juegan como la máquina. */
function step(room: Room, now: number): number {
  const { match: m, seats } = domino(room);
  const id = seats[m.turn];
  const move = !m.end && m.winner === null && legalMoves(m, m.turn).length > 0 ? chooseMove(m, m.turn) : null;
  if (id && move && room.state.players.find((p) => p.id === id)?.status === 'active') {
    room.playTile(id, move, now + 100);
    return now + 100;
  }
  const at = room.nextDeadline() ?? 0;
  room.tick(at);
  return at;
}
function playOut(room: Room): number {
  let now = 4000;
  for (let i = 0; i < 5000 && room.state.status === 'PLAYING'; i++) now = step(room, now);
  return now;
}

describe('Dominó en sala', () => {
  it('sienta las parejas elegidas y la máquina ocupa las sillas vacías', () => {
    expect(domino(playing(['a', 'b', 'c', 'd'])).seats).toEqual(['a', 'b', 'c', 'd']);
    expect(domino(playing(['a', 'b', 'c', 'd'], { partner: 1 })).seats).toEqual(['a', 'c', 'b', 'd']);
    expect(domino(playing(['a', 'b'])).seats).toEqual(['a', 'b', null, null]);
    expect(domino(playing(['a', 'b'], { partner: 1 })).seats).toEqual(['a', null, 'b', null]);
    expect(view(playing(['a', 'b']), 'b').seats.map((s) => [s.nickname, s.bot])).toEqual([['A', false], ['B', false], [DOMINO_BOTS[2], true], [DOMINO_BOTS[3], true]]);
  });

  it('cada quien recibe solo sus fichas; las de los demás, al terminar la mano', () => {
    const room = playing(['a', 'b', 'c', 'd']);
    for (const [seat, id] of ['a', 'b', 'c', 'd'].entries()) {
      const { table } = view(room, id);
      expect([table.seat, table.mine, table.reveal]).toEqual([seat, match(room).hands[seat], null]);
      expect(JSON.stringify(view(room, id))).not.toContain('shuffle');
    }
    let now = 4000;
    while (!match(room).end) now = step(room, now);
    expect(view(room, 'a').table.reveal).toEqual(match(room).hands);
    expect(view(room, 'a').nextHandAt).toBe(now + HAND_END_MS);
  });

  it('una jugada fuera de turno o imposible no cambia nada y devuelve la mesa a esa persona', () => {
    const room = playing(['a', 'b', 'c', 'd']);
    const before = match(room);
    const other = domino(room).seats[(before.turn + 1) % 4] ?? '';
    const mine = domino(room).seats[before.turn] ?? '';
    for (const [id, tile] of [[other, 27], [mine, 0], [mine, before.hands[(before.turn + 1) % 4]?.[0] ?? 0]] as const) {
      room.takeEffects();
      room.playTile(id, { tile, end: 'right' }, 5000);
      expect(match(room)).toBe(before);
      expect(room.takeEffects()).toMatchObject([{ kind: 'send', to: id, event: { type: 'game:view' } }]);
    }
  });

  it('la máquina juega a su ritmo, quien no lleva pasa solo y al agotarse el tiempo juega la máquina', () => {
    const room = playing(['a', 'b']);
    let now = 4000;
    const waits = new Set<number>();
    for (let i = 0; i < 400 && room.state.status === 'PLAYING'; i++) {
      const m = match(room);
      const wait = domino(room).dueAt - now;
      const isBot = domino(room).seats[m.turn] === null;
      const kind = m.end ? HAND_END_MS : legalMoves(m, m.turn).length === 0 ? PASS_MS : isBot ? BOT_MS : 30_000;
      expect(wait).toBe(kind + (m.line.length === 0 ? DEAL_MS : 0));
      waits.add(kind);
      room.tick(domino(room).dueAt - 1);
      expect(match(room)).toBe(m);
      now = domino(room).dueAt;
      room.tick(now);
    }
    expect(waits.size).toBe(4);
  });

  it('gana una pareja: las dos personas quedan primeras y la otra pareja, segunda', () => {
    const room = playing(['a', 'b', 'c', 'd']);
    playOut(room);
    const m = match(room);
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { reason: 'completed' } });
    const winners = ['a', 'b', 'c', 'd'].filter((_, s) => sideOf('parejas', s as Seat) === m.winner);
    const rows = room.state.results?.rows ?? [];
    expect(rows.filter((r) => r.position === 1).map((r) => r.playerId).sort()).toEqual(winners);
    expect(rows.filter((r) => r.position === 2 && !r.completed)).toHaveLength(2);
    for (const r of rows) expect(r.score).toBe(m.points[sideOf('parejas', ['a', 'b', 'c', 'd'].indexOf(r.playerId) as Seat)]);
  });

  it('perder contra la máquina no cuenta como victoria', () => {
    const outcomes = new Set<number>();
    for (let i = 0; i < 12; i++) {
      const room = playing(['a', 'b'], { partner: 1 }, `s${i}`);
      playOut(room);
      const positions = room.state.results?.rows.map((r) => r.position) ?? [];
      expect(positions).toEqual(match(room).winner === 0 ? [1, 1] : [2, 2]);
      outcomes.add(positions[0] ?? 0);
    }
    expect([...outcomes].sort()).toEqual([1, 2]);
  });

  it('si alguien se va, la máquina sigue por esa persona sin esperar su tiempo, hasta que no quede nadie', () => {
    const room = playing(['a', 'b', 'c', 'd']);
    let now = 4000;
    while (!legalMoves(match(room), match(room).turn).length || match(room).end) now = step(room, now);
    const id = domino(room).seats[match(room).turn] ?? '';
    room.leave(id, now + 10);
    expect(room.state.status).toBe('PLAYING');
    expect(domino(room).dueAt).toBe(now + 10 + BOT_MS + (match(room).line.length === 0 ? DEAL_MS : 0));
    const others = ['a', 'b', 'c', 'd'].filter((p) => p !== id);
    expect(view(room, others[0] ?? '').seats.filter((s) => s.bot)).toHaveLength(1);
    others.slice(0, 2).forEach((p) => room.leave(p, now + 20));
    expect(room.state.status).toBe('PLAYING');
    room.leave(others[2] ?? '', now + 30);
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { reason: 'abandoned' } });
  });

  it('quien ya ganó conserva la victoria aunque se vaya antes de ver el resultado', () => {
    const room = playing(['a', 'b', 'c', 'd']);
    let now = 4000;
    while (match(room).winner === null) now = step(room, now);
    expect(room.state.status).toBe('PLAYING');
    const winner = room.state.players.find((p) => p.status === 'finished')?.id ?? '';
    room.leave(winner, now + 10);
    playOut(room);
    expect(room.state.results?.rows.find((r) => r.playerId === winner)).toMatchObject({ position: 1, abandoned: false });
  });

  it('solo se admiten configuraciones y jugadas de la pantalla, y se abren las salas de antes', () => {
    const ok = (change: object): boolean => roomConfigSchema.safeParse({ ...config, ...change }).success;
    expect([ok({}), ok({ goal: 175 }), ok({ partner: 0 }), ok({ maxPlayers: 5 }), ok({ turnSec: 1 })]).toEqual([true, false, false, false, false]);
    const move = (payload: object): boolean => clientEventSchema.safeParse({ v: 1, type: 'domino:play', payload }).success;
    expect([move({ tile: 27, end: 'left' }), move({ tile: 28, end: 'left' }), move({ tile: 1, end: 'centro' })]).toEqual([true, false, false]);
    const state = structuredClone(playing(['a', 'b']).state) as Omit<RoomState, 'game'> & { game: Partial<NonNullable<RoomState['game']>> };
    delete state.game.domino;
    expect(upgradeState(state as RoomState).game?.domino).toBeNull();
  });

  it('todos los modos en sala: sillas, robo a su ritmo y puestos contando a la máquina', () => {
    const positions = new Set<number>();
    let draws = 0;
    for (const style of DOMINO_MODES) {
      const { seats, goal } = RULES[style];
      for (let i = 0; i < 6; i++) {
        const room = playing(['a', 'b'], { style, goal, maxPlayers: seats }, `${style}${i}`);
        expect(view(room, 'b').table).toMatchObject({ mode: style, seat: 1, counts: Array(seats).fill(RULES[style].hand) });
        let now = 4000;
        for (let n = 0; n < 9000 && room.state.status === 'PLAYING'; n++) {
          if (mustDraw(match(room))) {
            draws++;
            expect(domino(room).dueAt - now).toBe(DRAW_MS);
          }
          now = step(room, now);
        }
        const m = match(room);
        expect(room.state).toMatchObject({ status: 'FINISHED', results: { reason: 'completed' } });
        for (const r of room.state.results?.rows ?? []) {
          const side = sideOf(style, r.playerId === 'a' ? 0 : 1);
          expect([r.score, r.completed]).toEqual([m.points[side], m.winner === side]);
          expect(r.position === 1).toBe(m.winner === side);
          positions.add(r.position);
        }
      }
    }
    expect(draws).toBeGreaterThan(20);
    expect(positions.size).toBeGreaterThan(2);
  });

  it('no se cambia a un modo con menos sillas que personas, ni se admiten más personas que sillas', () => {
    const room = new Room(createRoomState('ABCDEF', { name: 'Sala', config }, profile('a'), 0), {}, settings, () => 'x');
    ['a', 'b', 'c'].forEach((id) => room.join(profile(id), 0));
    expect(() => room.update('a', { config: { ...config, style: 'mano', maxPlayers: 2 } })).toThrow();
    expect(room.state.config).toMatchObject({ style: 'parejas' });
    room.update('a', { config: { ...config, style: 'pintintin', goal: 150, maxPlayers: 3 } });
    expect(room.state.config).toMatchObject({ style: 'pintintin', maxPlayers: 3 });
    expect(roomConfigSchema.safeParse({ ...config, style: 'mano', maxPlayers: 4 }).success).toBe(false);
  });

  it('las salas y partidas abiertas antes de los modos siguen en parejas', () => {
    const state = structuredClone(playing(['a', 'b']).state);
    const { style, ...oldConfig } = state.config as DominoRoomConfig;
    expect(style).toBe('parejas');
    if (!state.game?.domino) throw new Error();
    const { mode, pozo, drawn, opener, spinner, up, down, ...oldMatch } = state.game.domino.match;
    const saved = { ...state, config: oldConfig, game: { ...state.game, domino: { ...state.game.domino, match: oldMatch } } } as unknown as RoomState;
    const upgraded = upgradeState(saved);
    expect(upgraded.config).toMatchObject({ style: 'parejas' });
    expect(upgraded.game?.domino?.match).toMatchObject({ mode, pozo, drawn, opener, spinner, up, down });
  });

  it('música: solo la cambia el anfitrión, llega a toda la sala y a quien se reconecta, y sigue si él se va', () => {
    const room = playing(['a', 'b', 'c']);
    room.takeEffects();
    expect(() => room.playMusic('b', 2, 10_000)).toThrow();
    room.playMusic('a', 2, 10_000);
    const music = { track: 2, startedAt: 10_000 + MUSIC_LEAD_MS };
    expect(room.takeEffects()).toContainEqual(expect.objectContaining({ to: 'all', event: expect.objectContaining({ type: 'room:update', payload: { room: expect.objectContaining({ music }) as unknown } }) as unknown }));
    room.join(profile('b'), 11_000);
    expect(room.view().music).toEqual(music);
    room.leave('a', 12_000);
    expect(room.view().music).toEqual(music);
    expect(room.state.hostId).toBe('b');
    room.playMusic('b', null, 13_000);
    expect(room.view().music).toBeNull();
    // Las salas abiertas antes de que hubiera música.
    const saved: Partial<RoomState> = structuredClone(room.state);
    delete saved.music;
    expect(upgradeState(saved as RoomState).music).toBeNull();
  });
});
