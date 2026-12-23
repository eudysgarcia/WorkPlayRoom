import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sleep, TestPlayer, TestServer } from './harness';

describe('caducidades (tiempos acortados)', () => {
  let server: TestServer;
  beforeAll(async () => {
    server = await TestServer.start({ vars: { RECONNECT_GRACE_MS: '700', LOBBY_IDLE_MS: '1500', FINISHED_TTL_MS: '1500', RACE_LIMIT_MS: '4000' } });
  });
  afterAll(() => server.stop());

  it.concurrent('quien no vuelve queda como abandonado y la partida sigue', async () => {
    const { code, players: [host, guest] } = await server.lobby(2);
    if (!host || !guest) throw new Error();
    host.send('game:start', {});
    await Promise.all([host.next('game:start'), guest.next('game:start')]);
    guest.close();
    await host.until((p) => p.room?.players.find((x) => x.id === guest.id)?.status === 'abandoned');
    expect(host.room?.status).toBe('PLAYING');
    const back = await TestPlayer.connect(server, code, guest.session);
    back.send('session:resume', {});
    expect((await back.next('error')).code).toBe('GAME_IN_PROGRESS');
    await host.finish();
    expect((await host.next('game:results')).results.rows.map((r) => [r.playerId, r.abandoned])).toEqual([[host.id, false], [guest.id, true]]);
    expect((await host.next('room:closed')).reason).toBe('expired');
    expect((await server.api('GET', `/api/rooms/${code}`)).status).toBe(404);
  });

  it.concurrent('la carrera termina en el límite de seguridad', async () => {
    const { players: [host] } = await server.lobby(2);
    host?.send('game:start', {});
    const results = (await host?.next('game:results'))?.results;
    expect(results?.reason).toBe('time');
    expect(results?.rows.map((r) => r.position)).toEqual([1, 1]);
  });

  it.concurrent('si todos abandonan, la partida se cierra', async () => {
    const { code, players } = await server.lobby(3);
    players[0]?.send('game:start', {});
    await Promise.all(players.map((p) => p.next('game:start')));
    players.forEach((p) => p.close());
    await sleep(3200);
    expect((await server.api('GET', `/api/rooms/${code}`)).status).toBe(404);
  });

  it.concurrent('una sala de espera vacía conserva el código y luego caduca', async () => {
    const { code, players } = await server.lobby(2);
    players.forEach((p) => p.close());
    await sleep(1000);
    expect(await (await server.api('GET', `/api/rooms/${code}`)).json()).toMatchObject({ players: 0, blocked: null });
    await sleep(1200);
    expect((await server.api('GET', `/api/rooms/${code}`)).status).toBe(404);
  });
});

describe('reinicio del servidor en plena partida', () => {
  let server: TestServer;
  beforeAll(async () => {
    server = await TestServer.start();
  });
  afterAll(() => server.stop());

  it('conserva tableros, progreso y reloj, y permite terminar', async () => {
    const { code, players: [host, guest] } = await server.lobby(2);
    if (!host || !guest) throw new Error();
    host.send('game:start', {});
    await Promise.all([host.next('game:start'), guest.next('game:start')]);
    await host.finish(2);
    await host.next('game:word-found', 2);
    await server.halt();
    await server.boot();
    const [h, g] = await Promise.all([TestPlayer.join(server, code, host.session), TestPlayer.join(server, code, guest.session)]);
    expect(h.game?.rows).toEqual(host.game?.rows);
    expect(h.game?.found).toHaveLength(2);
    expect(h.game?.endsAt).toBe(host.game?.endsAt);
    expect(g.game?.rows).toEqual(guest.game?.rows);
    await Promise.all([h.finish(), g.finish()]);
    expect((await h.next('game:results')).results.rows).toHaveLength(2);
  });
});
