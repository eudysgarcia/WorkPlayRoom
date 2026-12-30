import { dailyDay, dailyStop } from '@sopa/shared';
import { dailyCrossword } from '../../apps/backend/src/persistence/daily-crossword';
import type { DailyRanking, DailyStart, DailySubmit, TermineGameView, TermineRoomConfig } from '@sopa/shared';
import { exampleFor } from '@sopa/stop-game-engine';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sleep, TestPlayer, TestServer } from './harness';

let server: TestServer;
beforeAll(async () => {
  server = await TestServer.start();
});
afterAll(() => server.stop());

const stop = (p: TestPlayer): TermineGameView => {
  if (p.view?.game !== 'termine') throw new Error('sin partida de Termine');
  return p.view;
};
const phase = (p: TestPlayer, name: string, round = 1): Promise<void> => p.until(() => p.view?.game === 'termine' && p.view.phase === name && p.view.round === round);

describe.concurrent('Termine y retos diarios', () => {
  it('partida de tres rondas con reconexión y registro', async () => {
    const config: TermineRoomConfig = {
      game: 'termine', mode: 'score', categories: ['animal', 'comida', 'objeto'], rounds: 3, durationSec: 0, graceSec: 5, excluded: 'KÑQWXYZ', maxPlayers: 8,
    };
    const { code, players: [host, joined] } = await server.lobby(2, config);
    if (!host || !joined) throw new Error();
    let guest = joined;
    host.send('game:start', {});
    for (let round = 1; round <= 3; round++) {
      await Promise.all([phase(host, 'writing', round), phase(guest, 'writing', round)]);
      const { letter, categories } = stop(host);
      expect(stop(guest).letter).toBe(letter);
      const sheet = (pick: number): string[] => categories.map((c) => exampleFor(c, letter, pick) ?? '');
      if (round === 1) {
        guest.send('stop:answers', { round, answers: sheet(1) });
        guest.close();
        await host.next('player:disconnected');
        guest = await TestPlayer.join(server, code, guest.session);
        expect(stop(guest)).toMatchObject({ round: 1, answers: sheet(1) });
      }
      host.send('stop:done', { round, answers: sheet(0) });
      await phase(guest, 'closing', round);
      expect(stop(guest).sheets).toBeNull();
      guest.send('stop:done', { round, answers: sheet(1) });
      await Promise.all([phase(host, 'review', round), phase(guest, 'review', round)]);
      for (const s of stop(host).sheets ?? []) for (const category of categories.keys()) host.send('stop:mark', { round, playerId: s.playerId, category, points: s.playerId === host.session.playerId ? 100 : 50 });
      await guest.until(() => stop(guest).sheets?.every((s) => s.answers.every((a) => a.points !== null)) === true);
      host.send('stop:next', { round, phase: 'review' });
      guest.send('stop:next', { round, phase: 'review' });
      await Promise.all([phase(host, 'scores', round), phase(guest, 'scores', round)]);
      expect(stop(host).sheets).toHaveLength(2);
      host.send('stop:next', { round, phase: 'scores' });
      guest.send('stop:next', { round, phase: 'scores' });
    }
    const { results } = await host.next('game:results');
    expect(results.rows.map((r) => [r.score, r.found, r.total])).toEqual([[900, 9, 9], [450, 9, 9]]);
    const stats = async (): Promise<unknown> => (await server.api('GET', '/api/me/stats?game=termine', undefined, host.session.token)).json();
    for (let i = 0; i < 50 && ((await stats()) as { games: number }).games === 0; i++) await sleep(50);
    expect(await stats()).toMatchObject({ games: 1, wins: 1, history: [{ difficulty: 'sin-tiempo', mode: 'score' }] });
  });

  it('reto diario de Cruzao: un intento, validado en el servidor, con ranking', async () => {
    const [ana, luis] = await Promise.all([server.session('Ana'), server.session('Luis')]);
    const call = async <T>(method: string, path: string, token?: string, body?: unknown): Promise<T> => (await server.api(method, `/api/daily/cruzao${path}`, body, token)).json() as Promise<T>;
    expect((await server.api('POST', '/api/daily/cruzao/start', {})).status).toBe(401);
    const day = dailyDay(Date.now());
    const answers = dailyCrossword(day).entries.map((e) => e.answer);
    expect((await server.api('POST', '/api/daily/cruzao/submit', { day, answers }, ana.token)).status).toBe(400); // sin empezar

    const start = await call<DailyStart>('POST', '/start', ana.token, {});
    expect(start.challenge).toMatchObject({ game: 'cruzao' });
    for (const a of answers.filter((x) => x.length > 3)) expect(JSON.stringify(start)).not.toContain(`"${a}"`);
    expect((await call<DailyStart>('POST', '/start', ana.token, {})).attempt).toEqual(start.attempt); // recargar no reinicia el reloj

    const wrong = await call<DailySubmit>('POST', '/submit', ana.token, { day, answers: answers.with(0, 'AAA') });
    expect(wrong).toMatchObject({ accepted: false, attempt: { finishedAt: null } });
    const right = await call<DailySubmit>('POST', '/submit', ana.token, { day, answers });
    expect(right).toMatchObject({ accepted: true });
    expect(right.attempt.score).toBeGreaterThan(0);
    expect(await call<DailySubmit>('POST', '/submit', ana.token, { day, answers })).toEqual(right); // repetir no cambia nada

    await call('POST', '/start', luis.token, {});
    const ranking = await call<DailyRanking>('GET', '', luis.token);
    expect(ranking).toMatchObject({ day, players: 1, rows: [{ position: 1, nickname: 'Ana', you: false, score: right.attempt.score }], mine: { finishedAt: null, position: null } });
    expect(await call<DailyRanking>('GET', '')).toMatchObject({ mine: null, players: 1 });
    expect(JSON.stringify(ranking)).not.toContain(ana.playerId);
  });

  it('reto diario de Termine: mismas condiciones y puntos puestos por el servidor', async () => {
    const { token } = await server.session('Eva');
    const day = dailyDay(Date.now());
    const { letter, categories } = dailyStop(day);
    const start = (await (await server.api('POST', '/api/daily/termine/start', {}, token)).json()) as DailyStart;
    expect(start.challenge).toEqual({ game: 'termine', ...dailyStop(day) });
    const answers = categories.map((c, i) => (i === 0 ? '' : (exampleFor(c, letter) ?? '')));
    expect(await (await server.api('POST', '/api/daily/termine/submit', { day, answers }, token)).json()).toMatchObject({ accepted: true, attempt: { score: (categories.length - 1) * 100 } });
    // Mandar algo mejor después no sirve.
    const better = categories.map((c) => exampleFor(c, letter) ?? '');
    expect(await (await server.api('POST', '/api/daily/termine/submit', { day, answers: better }, token)).json()).toMatchObject({ attempt: { score: (categories.length - 1) * 100 } });
    expect((await server.api('GET', '/api/daily/suquika')).status).toBe(404);
    expect((await server.api('POST', '/api/daily/termine/submit', { day: 'ayer', answers }, token)).status).toBe(400);
  });
});
