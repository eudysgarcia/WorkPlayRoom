import { movesFor } from '@sopa/domino-engine';
import type { DominoGameView, DominoRoomConfig } from '@sopa/shared';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { sleep, TestPlayer, TestServer } from './harness';

let server: TestServer;
beforeAll(async () => {
  server = await TestServer.start({ vars: { DOMINO_PACE_OVERRIDE_MS: '20' } });
});
afterAll(() => server.stop());

const game = (p: TestPlayer): DominoGameView => {
  if (p.view?.game !== 'domino') throw new Error('sin partida de Dominó');
  return p.view;
};

/** Juega la primera ficha que encaje cada vez que le toca, hasta que la partida acaba. */
async function playAlong(p: TestPlayer, until: () => boolean): Promise<void> {
  let step = -1;
  for (;;) {
    await p.until(() => until() || (game(p).turnEndsAt !== null && game(p).table.turn === game(p).table.seat && game(p).table.step !== step), 60_000);
    if (until()) return;
    const { table } = game(p);
    step = table.step;
    const [move] = movesFor(table.mine, table);
    if (!move) throw new Error('le toca sin tener ficha');
    p.send('domino:play', move);
    // Por debajo del límite de mensajes.
    await sleep(100);
  }
}

it('partida de Dominó: máquina en las sillas vacías, reconexión, resultado y registro', async () => {
  const config: DominoRoomConfig = { game: 'domino', mode: 'race', style: 'parejas', goal: 100, bonuses: true, turnSec: 60, partner: 2, maxPlayers: 4 };
  const { code, players: [host, joined] } = await server.lobby(2, config);
  if (!host || !joined) throw new Error();
  let guest = joined;
  host.send('game:start', {});
  await Promise.all([host, guest].map((p) => p.until(() => p.view?.game === 'domino')));
  expect(game(host).seats.map((s) => s.bot)).toEqual([false, false, true, true]);
  expect(game(host).table.mine.filter((t) => game(guest).table.mine.includes(t))).toEqual([]);
  expect(game(host).table.reveal).toBeNull();

  const secondHand = (p: TestPlayer) => () => game(p).table.hand > 1 || p.all('game:results').length > 0;
  await Promise.all([host, guest].map((p) => playAlong(p, secondHand(p))));
  if (host.all('game:results').length === 0) {
    guest.close();
    await host.next('player:disconnected');
    guest = await TestPlayer.join(server, code, guest.session);
    expect(game(guest).table).toMatchObject({ seat: 1, hand: game(host).table.hand });
  }
  await Promise.all([host, guest].map((p) => playAlong(p, () => p.all('game:results').length > 0)));
  const { results } = await host.next('game:results');
  expect(results.rows.map((r) => r.position).sort()).toEqual([1, 2]);
  const [winner] = results.rows;
  expect(winner).toMatchObject({ position: 1, completed: true, total: 100 });
  const token = [host, guest].find((p) => p.id === winner?.playerId)?.session.token;
  const stats = async (): Promise<{ games: number }> => (await server.api('GET', '/api/me/stats?game=domino', undefined, token)).json() as Promise<{ games: number }>;
  for (let i = 0; i < 50 && (await stats()).games === 0; i++) await sleep(50);
  expect(await stats()).toMatchObject({ games: 1, wins: 1, history: [{ difficulty: 'a-100', position: 1 }] });
}, 120_000);

it('mano a mano en sala: dos sillas, pozo que se roba y una sola persona ganadora', async () => {
  const config: DominoRoomConfig = { game: 'domino', mode: 'race', style: 'mano', goal: 100, bonuses: true, turnSec: 60, partner: 2, maxPlayers: 2 };
  const { players: [host, guest] } = await server.lobby(2, config);
  if (!host || !guest) throw new Error();
  host.send('game:start', {});
  await Promise.all([host, guest].map((p) => p.until(() => p.view?.game === 'domino')));
  expect(game(host)).toMatchObject({ seats: [{ bot: false }, { bot: false }], table: { mode: 'mano', pozo: 14, counts: [7, 7] } });
  await Promise.all([host, guest].map((p) => playAlong(p, () => p.all('game:results').length > 0)));
  const { results } = await host.next('game:results');
  expect(results.rows.map((r) => [r.position, r.completed])).toEqual([[1, true], [2, false]]);
}, 120_000);

it('la bachata del anfitrión llega a toda la sala, y nadie más la puede cambiar', async () => {
  const config: DominoRoomConfig = { game: 'domino', mode: 'race', style: 'mano', goal: 100, bonuses: true, turnSec: 60, partner: 1, maxPlayers: 2 };
  const { code, players: [host, joined] } = await server.lobby(2, config);
  if (!host || !joined) throw new Error();
  const musicOf = (p: TestPlayer) => p.all('room:update').at(-1)?.room.music;
  host.send('room:music', { track: 4 });
  await Promise.all([host, joined].map((p) => p.until(() => musicOf(p)?.track === 4)));
  expect(musicOf(joined)).toEqual(musicOf(host));
  joined.send('room:music', { track: 7 });
  expect(await joined.next('error')).toMatchObject({ code: 'NOT_HOST' });
  joined.close();
  const back = await TestPlayer.join(server, code, joined.session);
  expect(back.all('session:resume').at(-1)?.room.music).toEqual(musicOf(host));
  host.send('room:music', { track: null });
  await back.until(() => musicOf(back) === null);
});
