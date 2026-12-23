import { publicView } from '@sopa/crossword-engine';
import type { CrosswordPuzzle } from '@sopa/crossword-engine';
import type { CruzaoRoomConfig, RoomConfig, TermineGameView, TermineRoomConfig } from '@sopa/shared';
import { roomConfigSchema } from '@sopa/shared';
import { exampleFor } from '@sopa/stop-game-engine';
import { describe, expect, it } from 'vitest';
import { createRoomState, Room } from '../../apps/backend/src/rooms/room';
import type { Effect } from '../../apps/backend/src/rooms/room';
import { isCrossword } from '../../apps/backend/src/rooms/state';
import { LETTER_MS, REVIEW_MS, SCORES_MS, SYNC_MARGIN_MS } from '../../apps/backend/src/rooms/stop-match';

const profile = (id: string) => ({ id, nickname: id, avatar: 0 });
const SETTINGS = {
  countdownMs: 4000, reconnectGraceMs: 60_000, lobbyIdleMs: 600_000, finishedTtlMs: 900_000, raceLimitMs: 1_200_000, fairnessTolerance: 0.06, scoreDurationOverrideMs: null,
};
function playing(config: RoomConfig, ids = ['a', 'b']): Room {
  let n = 0;
  const room = new Room(createRoomState('ABCDEF', { name: 'Sala', config }, profile(ids[0] ?? 'a'), 0), {}, SETTINGS, () => `id${n++}`);
  ids.forEach((id) => room.join(profile(id), 0));
  ids.slice(1).forEach((id) => room.setReady(id, true));
  room.start('a', 0);
  room.tick(4000);
  return room;
}

describe('Cruzao en sala', () => {
  const config: CruzaoRoomConfig = { game: 'cruzao', difficulty: 'facil', theme: 'todos', mode: 'race', durationSec: 180, maxPlayers: 8 };
  const puzzle = (room: Room): CrosswordPuzzle => {
    const board = room.boards['a'];
    if (!board || !isCrossword(board)) throw new Error('sin crucigrama');
    return board;
  };
  const words = (effects: Effect[]) => effects.flatMap((e) => (e.kind === 'send' && e.event.type === 'game:word-checked' ? [e.event.payload.outcome] : []));

  it('mismo tablero para todos, comprobación por palabra y victoria al completar', () => {
    const room = playing(config);
    expect(room.boards['a']).toEqual(room.boards['b']);
    const { entries } = puzzle(room);
    const [first] = entries;
    if (!first) throw new Error();
    room.takeEffects();
    const send = (entry: number, letters: string) => { room.word('b', { entry, letters }, 9000); return words(room.takeEffects()); };
    expect(send(0, 'Ñ'.repeat(first.length))).toEqual(['wrong']);
    expect(send(0, 'A')).toEqual(['ignored']);
    expect(send(0, first.answer)).toEqual(['correct']);
    expect(send(0, first.answer)).toEqual(['ignored']); // reintento de red
    expect(send(60, 'AAA')).toEqual(['ignored']);
    expect(room.state.players[1]).toMatchObject({ score: first.length * 10, solved: [0] });
    entries.slice(1).forEach((e) => room.word('b', { entry: e.id, letters: e.answer }, 20_000));
    // Con dos personas, solo faltaba una: la partida acaba.
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { rows: [{ playerId: 'b', completed: true, position: 1 }, { playerId: 'a', position: 2 }] } });
  });

  it('nunca envía respuestas sin resolver', () => {
    const room = playing(config);
    const { entries } = puzzle(room);
    const sent = JSON.stringify(room.takeEffects().filter((e) => e.kind === 'send'));
    expect(sent).toContain(JSON.stringify(publicView(puzzle(room)).entries[0]));
    for (const e of entries) expect(sent).not.toContain(`"${e.answer}"`);
    expect(sent).not.toContain('display');
  });
});

describe('Termine en sala', () => {
  const config: TermineRoomConfig = {
    game: 'termine', mode: 'score', categories: ['animal', 'comida', 'Cosas de playa'], rounds: 3, durationSec: 60, graceSec: 10, excluded: 'KÑQWXYZ', maxPlayers: 8,
  };
  const START = 4000;
  const view = (room: Room, id: string): TermineGameView => {
    room.takeEffects();
    room.join(profile(id), 0); // lo que recibiría al reconectarse
    const resume = room.takeEffects().flatMap((e) => (e.kind === 'send' && e.to === id && e.event.type === 'session:resume' ? [e.event.payload.game] : []))[0];
    if (resume?.game !== 'termine') throw new Error('sin partida');
    return resume;
  };
  /** Escribiendo la ronda 1. */
  const writing = (ids = ['a', 'b'], change: Partial<TermineRoomConfig> = {}) => {
    const room = playing({ ...config, ...change }, ids);
    const { letter } = view(room, 'a');
    room.tick(START + LETTER_MS);
    const answer = (category: string, pick = 0): string => exampleFor(category, letter, pick) ?? '';
    return { room, letter, answer, t: START + LETTER_MS };
  };

  /** Pone los mismos puntos a todo lo que falte. */
  const markAll = (room: Room, by: string, points: 0 | 25 | 50 | 100, now: number): void => {
    for (const s of view(room, by).sheets ?? []) s.answers.forEach((a, category) => { if (a.points === null) room.stop().mark(by, { round: view(room, by).round, playerId: s.playerId, category, points }, now); });
  };

  it('misma letra para todos, y nada se puede escribir mientras se anuncia', () => {
    const room = playing(config, ['a', 'b', 'c']);
    expect(new Set(['a', 'b', 'c'].map((id) => view(room, id).letter)).size).toBe(1);
    room.stop().write('a', { round: 1, answers: ['x', 'y', 'z'] });
    expect(view(room, 'a')).toMatchObject({ phase: 'letter', answers: ['', '', ''], round: 1, rounds: 3 });
  });

  it('«¡Terminé!» exige la hoja completa, da el margen y cierra para todos', () => {
    const { room, letter, answer, t } = writing(['a', 'b', 'c']);
    room.stop().done('a', { round: 1, answers: [answer('animal'), '', ''] }, t + 1000);
    expect(view(room, 'a').phase).toBe('writing');
    room.stop().done('a', { round: 1, answers: [answer('animal'), answer('comida'), `${letter}algo`] }, t + 2000);
    expect(view(room, 'b')).toMatchObject({ phase: 'closing', stoppedBy: 'a', phaseEndsAt: t + 12_000, sheets: null, answers: ['', '', ''] });
    // Segundo aviso o edición posterior: sin efecto.
    room.stop().done('a', { round: 1, answers: ['x', 'y', 'z'] }, t + 2500);
    expect(view(room, 'a').answers[0]).toBe(answer('animal'));
    // Otra persona termina casi a la vez: queda cerrada, pero no mueve el final.
    room.stop().done('b', { round: 1, answers: [answer('animal', 1), answer('comida'), `${letter}otra`] }, t + 2600);
    expect(view(room, 'c')).toMatchObject({ stoppedBy: 'a', done: ['a', 'b'], phaseEndsAt: t + 12_000 });
    room.stop().write('c', { round: 1, answers: [answer('animal')] });
    room.tick(t + 12_000 + SYNC_MARGIN_MS);
    expect(view(room, 'c').phase).toBe('review');
    room.stop().write('c', { round: 1, answers: ['tarde', 'tarde', 'tarde'] }); // respuesta tardía
    expect(view(room, 'c').answers).toEqual([answer('animal'), '', '']);
  });

  it('nadie ve las respuestas ajenas antes del cierre', () => {
    const { room, answer } = writing();
    room.takeEffects();
    room.stop().write('a', { round: 1, answers: [answer('animal'), 'Secreta', ''] });
    room.disconnect('b', 8000);
    room.join(profile('b'), 9000);
    const toB = JSON.stringify(room.takeEffects().filter((e) => e.kind === 'send' && e.to !== 'a'));
    expect(toB).not.toContain('Secreta');
    expect(view(room, 'b').sheets).toBeNull();
    expect(view(room, 'a').answers[1]).toBe('Secreta'); // quien se reconecta recupera lo suyo
  });

  it('los puntos los pone la sala, y cada cambio pide de nuevo el acuerdo de todos', () => {
    const { room, letter, t } = writing();
    room.stop().write('a', { round: 1, answers: ['Bolt', `${letter}uno`, ''] });
    room.stop().write('b', { round: 1, answers: ['Bolt', '', '¡!'] });
    room.tick(t + 60_000);
    expect(view(room, 'a').phase).toBe('writing'); // margen para las hojas que vienen de camino
    room.tick(t + 60_000 + SYNC_MARGIN_MS);
    const now = t + 61_000;
    // Nada viene puntuado, salvo lo que está en blanco.
    expect(view(room, 'a')).toMatchObject({ phase: 'review' });
    expect(view(room, 'a').sheets?.map((s) => s.answers.map((x) => x.points))).toEqual([[null, null, 0], [null, 0, 0]]);
    room.stop().next('a', { round: 1, phase: 'review' }, now);
    expect(view(room, 'a').ready).toEqual([]); // faltan respuestas por puntuar

    room.stop().mark('b', { round: 1, playerId: 'a', category: 0, points: 100 }, now);
    room.stop().mark('a', { round: 1, playerId: 'a', category: 1, points: 25 }, now);
    room.stop().mark('a', { round: 1, playerId: 'b', category: 0, points: 50 }, now);
    room.stop().mark('a', { round: 1, playerId: 'b', category: 1, points: 100 }, now); // en blanco: no se puntúa
    room.stop().mark('a', { round: 2, playerId: 'b', category: 0, points: 0 }, now); // otra ronda
    room.stop().mark('intruso', { round: 1, playerId: 'b', category: 0, points: 0 }, now);
    expect(view(room, 'b').sheets?.map((s) => s.answers.map((x) => [x.points, x.markedBy]))).toEqual([[[100, 'b'], [25, 'a'], [0, null]], [[50, 'a'], [0, null], [0, null]]]);

    room.stop().next('a', { round: 1, phase: 'review' }, now);
    expect(view(room, 'a').ready).toEqual(['a']);
    room.stop().mark('a', { round: 1, playerId: 'a', category: 1, points: 25 }, now); // mismo valor: nada cambia
    expect(view(room, 'a').ready).toEqual(['a']);
    room.stop().mark('a', { round: 1, playerId: 'a', category: 1, points: 50 }, now);
    expect(view(room, 'a').ready).toEqual([]); // nadie sube puntos después de cerrar el trato
    for (const id of ['a', 'b']) room.stop().next(id, { round: 1, phase: 'review' }, now);
    expect(view(room, 'a').phase).toBe('scores');
    expect(room.state.players.map((p) => [p.score, p.valid])).toEqual([[150, 2], [50, 1]]);
    room.stop().mark('b', { round: 1, playerId: 'b', category: 0, points: 100 }, now); // tarde
    expect(room.state.players.map((p) => p.score)).toEqual([150, 50]);

    room.tick(now + SCORES_MS);
    const second = view(room, 'a');
    expect(second).toMatchObject({ phase: 'letter', round: 2, sheets: null, answers: ['', '', ''] });
    expect(second.letter).not.toBe(letter);
    // Un mensaje atrasado de la ronda 1 no toca la 2.
    let clock = now + SCORES_MS + LETTER_MS;
    room.tick(clock);
    room.stop().write('a', { round: 1, answers: ['viejo', '', ''] });
    expect(view(room, 'a').answers[0]).toBe('');
    // Nadie escribe ni pulsa nada: el reloj del servidor lleva la partida hasta el final.
    for (let i = 0; i < 12 && room.state.status === 'PLAYING'; i++) {
      clock = room.nextDeadline() ?? clock;
      room.tick(clock);
    }
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { reason: 'completed', rows: [{ position: 1, score: 150, found: 2, total: 9 }, { position: 2, score: 50 }] } });
  });

  it('sin tiempo: espera a que alguien termine y entonces cuenta diez segundos', () => {
    const { room, letter, t } = writing(['a', 'b', 'c'], { durationSec: 0, graceSec: 0 });
    room.tick(t + 300_000);
    expect(view(room, 'a').phase).toBe('writing');
    // Rendirse no mete prisa a nadie.
    room.stop().done('c', { round: 1, answers: [`${letter}algo`], pass: true }, t + 301_000);
    expect(view(room, 'a')).toMatchObject({ phase: 'writing', done: ['c'], stoppedBy: null });
    room.stop().done('a', { round: 1, answers: ['x1', 'x2', 'x3'] }, t + 302_000);
    expect(view(room, 'b')).toMatchObject({ phase: 'closing', stoppedBy: 'a', phaseEndsAt: t + 312_000 });
    room.tick(t + 312_000 + SYNC_MARGIN_MS);
    expect(view(room, 'b').phase).toBe('review');
  });

  it('sin tiempo y sin que nadie termine: se cierra si todos se rinden o a los diez minutos', () => {
    const quit = writing(['a', 'b'], { durationSec: 0 });
    for (const id of ['a', 'b']) quit.room.stop().done(id, { round: 1, answers: [], pass: true }, quit.t + 1000);
    expect(view(quit.room, 'a').phase).toBe('scores'); // todo en blanco: nada que puntuar
    const { room, t } = writing(['a', 'b'], { durationSec: 0 });
    room.tick(t + 599_000);
    expect(view(room, 'a').phase).toBe('writing');
    room.tick(t + 600_000 + SYNC_MARGIN_MS);
    expect(view(room, 'a').phase).toBe('scores');
    expect(room.state.status).toBe('PLAYING');
  });

  it('no espera a quien se desconecta, y con una sola persona termina', () => {
    const { room, letter, answer, t } = writing(['a', 'b', 'c']);
    room.disconnect('c', t + 1000);
    for (const id of ['a', 'b']) room.stop().done(id, { round: 1, answers: [answer('animal'), answer('comida'), `${letter}cosa`] }, t + 5000);
    expect(view(room, 'a').phase).toBe('review');
    markAll(room, 'a', 100, t + 5500);
    room.stop().next('a', { round: 1, phase: 'review' }, t + 6000);
    room.disconnect('b', t + 7000); // solo faltaba esa persona
    expect(view(room, 'a').phase).toBe('scores');
    room.leave('b', t + 8000);
    expect(room.state.status).toBe('PLAYING');
    room.leave('c', t + 9000);
    expect(room.state).toMatchObject({ status: 'FINISHED', results: { rows: [{ playerId: 'a', position: 1 }, { abandoned: true }, { abandoned: true }] } });
  });

  it('la revisión vence sola, y lo que nadie puntuó vale 0', () => {
    const { room, letter, t } = writing();
    room.stop().write('a', { round: 1, answers: [`${letter}uno`, '', `${letter}dos`] });
    room.tick(t + 61_000);
    room.stop().mark('b', { round: 1, playerId: 'a', category: 0, points: 50 }, t + 62_000);
    room.tick(t + 61_000 + REVIEW_MS);
    expect(view(room, 'a')).toMatchObject({ phase: 'scores', sheets: [{ answers: [{ points: 50 }, { points: 0 }, { points: 0 }] }, {}] });
  });

  it('rechaza configuraciones injustas', () => {
    const ok = (change: object): boolean => roomConfigSchema.safeParse({ ...config, ...change }).success;
    expect(ok({})).toBe(true);
    expect(ok({ categories: ['animal', 'comida'] })).toBe(false);
    expect(ok({ categories: ['animal', 'comida', 'Playa', 'playa'] })).toBe(false);
    expect(ok({ excluded: 'ABCDEFGHIJKLMNÑOPQRSTUVW' })).toBe(false);
    expect(ok({ durationSec: 0 })).toBe(true);
    expect(ok({ rounds: 4 })).toBe(false);
    expect(ok({ mode: 'race' })).toBe(false);
  });
});
