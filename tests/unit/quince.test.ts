import { cellToward, createSlide, inPlace, isSolvable, isSolved, newRun, playTaps, slide, SLIDE_SIZES, tileCount } from '@sopa/fifteen-engine';
import { clientEventSchema, roomConfigSchema } from '@sopa/shared';
import type { QuinceGameView, QuinceRoomConfig } from '@sopa/shared';
import { describe, expect, it } from 'vitest';
import { createRoomState, Room } from '../../apps/backend/src/rooms/room';
import type { Effect } from '../../apps/backend/src/rooms/room';
import { upgradeState } from '../../apps/backend/src/rooms/state';
import type { RoomState } from '../../apps/backend/src/rooms/state';
import { solve3x3 } from '../slide-solver';

const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, 0];

describe('motor de Quince', () => {
  it('todas las mezclas tienen solución y ninguna viene casi hecha', () => {
    for (const size of SLIDE_SIZES) {
      for (let i = 0; i < 1500; i++) {
        const tiles = createSlide(size, `m${i}`);
        expect([...tiles].sort((a, b) => a - b)).toEqual(Array.from({ length: size * size }, (_, n) => n));
        expect(isSolvable(tiles, size)).toBe(true);
        expect(isSolved(tiles)).toBe(false);
      }
      expect(createSlide(size, 'a')).toEqual(createSlide(size, 'a'));
      expect(createSlide(size, 'a')).not.toEqual(createSlide(size, 'b'));
    }
  });

  it('la regla de paridad acierta: mover nunca la cambia e intercambiar dos fichas sí', () => {
    for (const size of SLIDE_SIZES) {
      let tiles: readonly number[] = [...Array.from({ length: tileCount(size) }, (_, i) => i + 1), 0];
      expect(isSolvable(tiles, size)).toBe(true);
      for (let i = 0; i < 400; i++) {
        tiles = slide(tiles, size, (i * 7 + 3) % (size * size))?.tiles ?? tiles;
        expect(isSolvable(tiles, size)).toBe(true);
      }
      expect(isSolvable(tiles.map((n) => (n === 1 ? 2 : n === 2 ? 1 : n)), size)).toBe(false);
    }
    for (let i = 0; i < 5; i++) {
      const start = createSlide(3, `r${i}`);
      expect(playTaps(newRun(start), 3, solve3x3(start))?.tiles).toEqual(SOLVED);
    }
  });

  it('desliza una ficha o varias, y rechaza lo que no está en línea con el hueco', () => {
    expect(slide(SOLVED, 3, 7)).toEqual({ tiles: [1, 2, 3, 4, 5, 6, 7, 0, 8], moved: 1 });
    expect(slide(SOLVED, 3, 6)).toEqual({ tiles: [1, 2, 3, 4, 5, 6, 0, 7, 8], moved: 2 });
    expect(slide(SOLVED, 3, 2)).toEqual({ tiles: [1, 2, 0, 4, 5, 3, 7, 8, 6], moved: 2 });
    for (const cell of [8, 0, 4, -1, 9]) expect(slide(SOLVED, 3, cell)).toBeNull();
    expect((['left', 'right', 'up', 'down'] as const).map((d) => cellToward(SOLVED, 3, d))).toEqual([null, 7, null, 5]);
    expect(inPlace([1, 2, 3, 4, 5, 6, 7, 0, 8])).toBe(7);
  });

  it('un lote con un toque inválido, o tras resolver, no vale', () => {
    const run = newRun([1, 2, 3, 4, 5, 6, 0, 7, 8]);
    expect(playTaps(run, 3, [8])).toEqual({ tiles: SOLVED, taps: 1, moves: 2 });
    expect(playTaps(run, 3, [7, 0])).toBeNull();
    expect(playTaps(run, 3, [8, 7])).toBeNull();
  });
});

describe('Quince en sala', () => {
  const config: QuinceRoomConfig = { game: 'quince', mode: 'race', size: 3, maxPlayers: 8 };
  const profile = (id: string) => ({ id, nickname: id, avatar: 0 });
  const settings = {
    countdownMs: 4000, reconnectGraceMs: 60_000, lobbyIdleMs: 600_000, finishedTtlMs: 900_000, raceLimitMs: 1_200_000, fairnessTolerance: 0.06, scoreDurationOverrideMs: null,
  };
  const playing = (ids = ['a', 'b', 'c'], size: QuinceRoomConfig['size'] = 3): Room => {
    let n = 0;
    const room = new Room(createRoomState('ABCDEF', { name: 'Sala', config: { ...config, size } }, profile(ids[0] ?? 'a'), 0), {}, settings, () => `id${n++}`);
    ids.forEach((id) => room.join(profile(id), 0));
    ids.slice(1).forEach((id) => room.setReady(id, true));
    room.start('a', 0);
    room.tick(4000);
    return room;
  };
  const view = (room: Room, id: string): QuinceGameView => {
    room.takeEffects();
    room.join(profile(id), 0);
    const game = room.takeEffects().flatMap((e) => (e.kind === 'send' && e.to === id && e.event.type === 'session:resume' ? [e.event.payload.game] : []))[0];
    if (game?.game !== 'quince') throw new Error('sin partida');
    return game;
  };
  const sent = (effects: Effect[], type: string) => effects.filter((e) => e.kind === 'send' && e.event.type === type);

  it('misma mezcla para todos, avance que sube y baja, y gana quien ordena primero', () => {
    const room = playing();
    const start = view(room, 'a');
    expect(view(room, 'b').tiles).toEqual(start.tiles);
    expect(room.view().players.map((p) => p.found)).toEqual([1, 1, 1].map(() => inPlace(start.tiles)));
    const path = solve3x3(start.tiles);
    const seen: number[] = [];
    path.slice(0, -1).forEach((cell, i) => {
      room.moveTiles('a', { from: i, cells: [cell] }, 5000 + i);
      seen.push(room.view().players[0]?.found ?? -1);
      expect(seen.at(-1)).toBe(inPlace(view(room, 'a').tiles));
    });
    expect(seen.some((n, i) => i > 0 && n < (seen[i - 1] ?? 0))).toBe(true);
    expect(view(room, 'b').tiles).toEqual(start.tiles);
    room.moveTiles('a', { from: path.length - 1, cells: path.slice(-1) }, 9000);
    expect(room.state.status).toBe('PLAYING');
    room.moveTiles('b', { from: 0, cells: path }, 9500);
    // Solo faltaba una persona: la partida acaba y queda última.
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { reason: 'completed', rows: [
      { playerId: 'a', position: 1, completed: true, elapsedMs: 5000, found: 8, total: 8 }, { playerId: 'b', position: 2, completed: true }, { playerId: 'c', position: 3, completed: false },
    ] } });
  });

  it('un lote repetido, adelantado o imposible no se aplica y devuelve el tablero bueno', () => {
    const room = playing();
    const { tiles } = view(room, 'a');
    const path = solve3x3(tiles);
    room.moveTiles('a', { from: 0, cells: path.slice(0, 3) }, 5000);
    const good = view(room, 'a');
    expect(good.taps).toBe(3);
    for (const bad of [{ from: 0, cells: path.slice(0, 3) }, { from: 5, cells: path.slice(3, 4) }, { from: 3, cells: [good.tiles.indexOf(0)] }]) {
      room.takeEffects();
      room.moveTiles('a', bad, 5100);
      const effects = room.takeEffects();
      expect(sent(effects, 'game:view')).toMatchObject([{ to: 'a', event: { payload: { game: { tiles: good.tiles, taps: 3 } } } }]);
      expect(effects).toHaveLength(1);
    }
  });

  it('al agotarse el tiempo gana quien tiene más fichas en su sitio', () => {
    const room = playing(['a', 'b']);
    const path = solve3x3(view(room, 'a').tiles);
    room.moveTiles('b', { from: 0, cells: path.slice(0, -1) }, 6000);
    room.tick(room.nextDeadline() ?? 0);
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { reason: 'time', rows: [{ playerId: 'b', position: 1, found: 7, completed: false }, { playerId: 'a', position: 2 }] } });
    room.moveTiles('a', { from: 0, cells: path.slice(0, 1) }, 10_000_000);
    expect(room.state.status).toBe('FINISHED');
  });

  it('las salas guardadas antes de Quince se siguen abriendo', () => {
    const state = structuredClone(playing().state) as Omit<RoomState, 'game'> & { game: Partial<NonNullable<RoomState['game']>> };
    delete state.game.slides;
    expect(upgradeState(state as RoomState).game?.slides).toBeNull();
  });

  it('solo se admiten los tamaños de la pantalla y lotes cortos', () => {
    const ok = (change: object): boolean => roomConfigSchema.safeParse({ ...config, ...change }).success;
    expect([ok({}), ok({ size: 10 }), ok({ size: 11 }), ok({ size: 2 }), ok({ mode: 'score' })]).toEqual([true, true, false, false, false]);
    const move = (cells: number[]): boolean => clientEventSchema.safeParse({ v: 1, type: 'quince:move', payload: { from: 0, cells } }).success;
    expect([move([1]), move([99]), move([]), move([100]), move(Array<number>(41).fill(1))]).toEqual([true, true, false, false, false]);
  });

  it('en 10×10 se juega y se termina, y hay más tiempo cuanto más grande es el tablero', () => {
    const minutes = (size: QuinceRoomConfig['size']): number => {
      const { game } = playing(['a', 'b'], size).state;
      return ((game?.endsAt ?? 0) - (game?.startedAt ?? 0)) / 60_000;
    };
    expect(([3, 5, 6, 7, 8, 10] as const).map(minutes)).toEqual([40, 40, 80, 80, 120, 120]);

    const room = playing(['a', 'b'], 10);
    expect(view(room, 'a')).toMatchObject({ size: 10, taps: 0 });
    // Se deja el tablero a falta de una fila para no depender de un programa que resuelva 99 fichas.
    const almost = slide([...Array.from({ length: 99 }, (_, i) => i + 1), 0], 10, 90)?.tiles ?? [];
    if (!room.state.game?.slides) throw new Error();
    room.state.game.slides['a'] = newRun(almost);
    room.moveTiles('a', { from: 0, cells: [99] }, 9000);
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { rows: [{ playerId: 'a', position: 1, completed: true, found: 99, total: 99 }, { playerId: 'b', position: 2 }] } });
  });
});
