import { solveByLogic } from '@sopa/sudoku-engine';
import { PROTOCOL_VERSION } from '@sopa/shared';
import type { MultiplayerStats, SuquikaRoomConfig } from '@sopa/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { roomConfig, sleep, TestPlayer, TestServer } from './harness';

let server: TestServer;
beforeAll(async () => {
  server = await TestServer.start();
});
afterAll(() => server.stop());

const config: SuquikaRoomConfig = { game: 'suquika', difficulty: 'facil', mode: 'race', durationSec: 300, lives: true, maxPlayers: 8 };

function answers(player: TestPlayer): { cell: number; digit: number }[] {
  const { puzzle } = player.sudoku ?? { puzzle: '' };
  const { solution } = solveByLogic(puzzle);
  return [...puzzle].flatMap((d, cell) => (d === '0' ? [{ cell, digit: Number(solution?.[cell]) }] : []));
}
async function solve(player: TestPlayer, from = 0): Promise<void> {
  for (const answer of answers(player).slice(from)) {
    player.send('game:place', answer);
    await sleep(100); // por debajo del límite de mensajes
  }
}
const stats = async (player: TestPlayer, game: string): Promise<MultiplayerStats> =>
  (await (await server.api('GET', `/api/me/stats?game=${game}`, undefined, player.session.token)).json()) as MultiplayerStats;

describe.concurrent('Suquika', () => {
  it('partida completa con reconexión, registro separado por juego y sala de un solo juego', async () => {
    const { code, players: [host, guest] } = await server.lobby(2, config);
    if (!host || !guest) throw new Error();
    host.send('game:start', {});
    await Promise.all([host.next('game:start'), guest.next('game:start')]);
    expect(host.sudoku?.puzzle).toBe(guest.sudoku?.puzzle);

    const [first, second] = answers(guest);
    if (!first || !second) throw new Error();
    guest.send('game:place', first);
    expect(await guest.next('game:placed')).toMatchObject({ outcome: 'correct', score: 10, mistakes: 0 });
    guest.send('game:place', { cell: second.cell, digit: (second.digit % 9) + 1 });
    expect((await guest.next('game:placed', 2)).outcome).toBe('wrong');
    guest.close();
    await host.next('player:disconnected');
    const back = await TestPlayer.join(server, code, guest.session);
    expect(back.sudoku).toMatchObject({ puzzle: guest.sudoku?.puzzle, placed: [first], missed: [{ cell: second.cell }] }); // recargar no devuelve oportunidades
    // Lo que hace un jugador no llega a los demás.
    expect(host.all('game:placed')).toEqual([]);

    await solve(host);
    const { results } = await back.next('game:results');
    expect(results.rows.map((r) => [r.playerId, r.position, r.found, r.total])).toEqual([[host.id, 1, 39, 39], [guest.id, 2, 1, 39]]);

    for (let i = 0; i < 50 && (await stats(host, 'suquika')).games === 0; i++) await sleep(50);
    expect(await stats(host, 'suquika')).toMatchObject({ games: 1, wins: 1, bestRaceMs: results.rows[0]?.elapsedMs });
    expect(await stats(host, 'sopa-boba')).toMatchObject({ games: 0 });
    expect((await server.api('GET', '/api/me/stats?game=ajedrez', undefined, host.session.token)).status).toBe(400);

    // La sala sigue siendo de Suquika: no admite pasar a otro juego.
    host.send('room:rematch', {});
    await host.until((p) => p.room?.status === 'WAITING');
    host.send('room:update', { name: 'Otra', config: roomConfig() });
    expect((await host.next('error')).code).toBe('INVALID_STATE');
    expect(host.room).toMatchObject({ name: 'Sala de prueba', config: { game: 'suquika' } });
  });

  it('rechaza configuraciones y números imposibles', async () => {
    const { token } = await server.session('Eva');
    for (const bad of [{ difficulty: 'personalizada' }, { durationSec: 180 }, { maxPlayers: 9 }, { game: 'ajedrez' }]) {
      expect((await server.api('POST', '/api/rooms', { name: 'Sala', config: { ...config, ...bad } }, token)).status, JSON.stringify(bad)).toBe(400);
    }
    const { players: [host] } = await server.lobby(2, config);
    for (const payload of [{ cell: 81, digit: 1 }, { cell: 0, digit: 0 }, { cell: 0.5, digit: 3 }]) {
      host?.raw(JSON.stringify({ v: PROTOCOL_VERSION, type: 'game:place', payload }));
    }
    await host?.next('error', 3);
    expect(host?.all('error').map((e) => e.code)).toEqual(['BAD_REQUEST', 'BAD_REQUEST', 'BAD_REQUEST']);
  });

  it('una pestaña antigua, que no envía el juego, sigue creando salas de Sopa Boba', async () => {
    const { token } = await server.session('Eva');
    const old: Record<string, unknown> = { ...roomConfig() };
    delete old['game'];
    const res = await server.api('POST', '/api/rooms', { name: 'Sala', config: old }, token);
    expect(res.status).toBe(201);
    const { code } = (await res.json()) as { code: string };
    expect(await (await server.api('GET', `/api/rooms/${code}`)).json()).toMatchObject({ config: { game: 'sopa-boba' } });
    expect((await server.api('GET', '/api/me/stats', undefined, token)).status).toBe(200);
  });
});
