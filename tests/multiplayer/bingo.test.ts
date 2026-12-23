import { cellsIn, hasBingo } from '@sopa/bingo-engine';
import type { BingoGameView, BingoRoomConfig } from '@sopa/shared';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { sleep, TestPlayer, TestServer } from './harness';

let server: TestServer;
beforeAll(async () => {
  server = await TestServer.start({ vars: { BINGO_BALL_OVERRIDE_MS: '60' } });
});
afterAll(() => server.stop());

const game = (p: TestPlayer): BingoGameView => {
  if (p.view?.game !== 'bingo') throw new Error('sin partida de Bingo');
  return p.view;
};

it('partida de Bingo con reconexión, bingo validado y registro', async () => {
  const config: BingoRoomConfig = { game: 'bingo', mode: 'race', pattern: 'linea', paceSec: 4, maxPlayers: 8 };
  const { code, players: [host, joined] } = await server.lobby(2, config);
  if (!host || !joined) throw new Error();
  let guest = joined;
  host.send('game:start', {});
  await Promise.all([host, guest].map((p) => p.until(() => p.view?.game === 'bingo' && p.view.called.length >= 5)));
  expect(game(guest).card).not.toEqual(game(host).card);
  expect(game(guest).called.slice(0, 5)).toEqual(game(host).called.slice(0, 5));
  host.send('bingo:claim', {});
  await host.until(() => game(host).blockedFor > 0);

  guest.close();
  await host.next('player:disconnected');
  guest = await TestPlayer.join(server, code, guest.session);
  await guest.until(() => hasBingo('linea', cellsIn({ card: game(guest).card }, game(guest).called)));
  for (const cell of cellsIn({ card: game(guest).card }, game(guest).called)) guest.send('bingo:mark', { cell });
  guest.send('bingo:claim', {});
  const { results } = await host.next('game:results');
  expect(results.rows.map((r) => [r.playerId, r.position, r.completed])).toEqual([[guest.session.playerId, 1, true], [host.session.playerId, 2, false]]);
  const stats = async (): Promise<{ games: number }> => (await server.api('GET', '/api/me/stats?game=bingo', undefined, guest.session.token)).json() as Promise<{ games: number }>;
  for (let i = 0; i < 50 && (await stats()).games === 0; i++) await sleep(50);
  expect(await stats()).toMatchObject({ games: 1, wins: 1, history: [{ difficulty: 'linea', position: 1 }] });
});
