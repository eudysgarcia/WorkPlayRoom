import type { QuinceGameView, QuinceRoomConfig } from '@sopa/shared';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { solve3x3 } from '../slide-solver';
import { sleep, TestPlayer, TestServer } from './harness';

let server: TestServer;
beforeAll(async () => {
  server = await TestServer.start();
});
afterAll(() => server.stop());

const game = (p: TestPlayer): QuinceGameView => {
  if (p.view?.game !== 'quince') throw new Error('sin partida de Quince');
  return p.view;
};

it('partida de Quince con reconexión a mitad, resultado y registro', async () => {
  const config: QuinceRoomConfig = { game: 'quince', mode: 'race', size: 3, maxPlayers: 8 };
  const { code, players: [host, joined] } = await server.lobby(2, config);
  if (!host || !joined) throw new Error();
  let guest = joined;
  host.send('game:start', {});
  await Promise.all([host, guest].map((p) => p.until(() => p.view?.game === 'quince')));
  expect(game(guest).tiles).toEqual(game(host).tiles);
  const path = solve3x3(game(guest).tiles);
  guest.send('quince:move', { from: 0, cells: path.slice(0, 5) });
  // El avance solo se difunde si cambia; el emoji confirma que el lote ya se procesó.
  guest.send('reaction:send', { emoji: '🔥' });
  await host.next('reaction');

  guest.close();
  await host.next('player:disconnected');
  guest = await TestPlayer.join(server, code, guest.session);
  expect(game(guest).taps).toBe(5);
  guest.send('quince:move', { from: 5, cells: path.slice(5) });
  const { results } = await host.next('game:results');
  expect(results.rows.map((r) => [r.playerId, r.position, r.completed])).toEqual([[guest.session.playerId, 1, true], [host.session.playerId, 2, false]]);
  const stats = async (): Promise<{ games: number }> => (await server.api('GET', '/api/me/stats?game=quince', undefined, guest.session.token)).json() as Promise<{ games: number }>;
  for (let i = 0; i < 50 && (await stats()).games === 0; i++) await sleep(50);
  expect(await stats()).toMatchObject({ games: 1, wins: 1, history: [{ difficulty: '3x3', position: 1 }] });
});
