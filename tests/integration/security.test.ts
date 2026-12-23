import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORIGIN, roomConfig, TestPlayer, TestServer } from '../multiplayer/harness';

let server: TestServer;
beforeAll(async () => {
  server = await TestServer.start();
});
afterAll(() => server.stop());

describe('sesiones', () => {
  it('guarda solo el hash de la credencial', async () => {
    const s = await server.session('Eva');
    const [row] = await server.query<{ token_hash: string }>(`SELECT token_hash FROM players WHERE id = '${s.playerId}'`);
    expect(row?.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(s.token).not.toContain(row?.token_hash);
  });
  it('el identificador público no sirve como credencial', async () => {
    const s = await server.session('Eva');
    const other = await server.session('Mal');
    const forged = `${s.playerId}.${other.token.split('.')[1]}`;
    for (const token of [s.playerId, forged, `${s.playerId}.${'A'.repeat(43)}`, "' OR 1=1 --"]) {
      expect((await server.api('GET', '/api/me/stats', undefined, token)).status).toBe(401);
    }
    const code = await server.createRoom(s.token);
    await expect(TestPlayer.connect(server, code, { ...s, token: forged })).rejects.toThrow();
  });
  it('actualiza el perfil y lo valida', async () => {
    const s = await server.session('  Eva \u0000  María ');
    const code = await server.createRoom(s.token);
    expect(await (await server.api('GET', `/api/rooms/${code}`)).json()).toMatchObject({ hostName: 'Eva María' });
    expect((await server.api('PUT', '/api/session', { nickname: 'Ñoño', avatar: 5 }, s.token)).status).toBe(200);
    for (const bad of [{ nickname: '   ', avatar: 1 }, { nickname: 'x'.repeat(17), avatar: 1 }, { nickname: 'ok', avatar: 99 }, {}]) {
      expect((await server.api('PUT', '/api/session', bad, s.token)).status).toBe(400);
    }
  });
});

describe('entrada no confiable', () => {
  it('rechaza orígenes ajenos en HTTP y WebSocket, y responde CORS al propio', async () => {
    const s = await server.session('Eva');
    const code = await server.createRoom(s.token);
    const evil = await server.api('GET', `/api/rooms/${code}`, undefined, undefined, { origin: 'https://malo.example' });
    expect(evil.status).toBe(403);
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();
    await expect(TestPlayer.connect(server, code, s, 'https://malo.example')).rejects.toThrow();
    const pre = await server.api('OPTIONS', '/api/rooms');
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-origin')).toBe(ORIGIN);
  });
  it('rechaza cuerpos enormes, JSON roto y configuraciones imposibles', async () => {
    const { token } = await server.session('Eva');
    const post = async (body: unknown) => (await server.api('POST', '/api/rooms', body, token)).status;
    expect(await post('{')).toBe(400);
    expect(await post({ name: 'x'.repeat(9000), config: roomConfig() })).toBe(400);
    for (const bad of [{ size: 99 }, { wordCount: 25 }, { directions: ['E' as const] }, { maxPlayers: 9 }, { directions: ['E' as const, 'E' as const] }]) {
      expect(await post({ name: 'Sala', config: roomConfig(bad) }), JSON.stringify(bad)).toBe(400);
    }
  });
  it('sobrevive a mensajes basura y corta a quien insiste', async () => {
    const { players: [host, guest] } = await server.lobby(2);
    if (!host || !guest) throw new Error();
    guest.raw('no es json');
    guest.raw('x'.repeat(5000));
    guest.raw(JSON.stringify({ v: 99, type: 'player:ready', payload: {} }));
    guest.raw(JSON.stringify({ v: 1, type: 'game:word-found', payload: { score: 9999 } }));
    await guest.next('error', 4);
    expect(guest.all('error').map((e) => e.code)).toEqual(['BAD_REQUEST', 'BAD_REQUEST', 'UNSUPPORTED_VERSION', 'BAD_REQUEST']);
    for (let i = 0; i < 6; i++) guest.send('reaction:send', { emoji: '🔥' });
    await guest.until((p) => p.all('error').some((e) => e.code === 'RATE_LIMITED'));
    expect(host.all('reaction').length).toBeLessThanOrEqual(4);
    for (let i = 0; i < 200; i++) guest.raw('spam');
    await guest.until((p) => p.closeCode === 4008);
    host.send('room:update', { name: 'Sigue viva' });
    await host.until((p) => p.room?.name === 'Sigue viva');
  });
  it('no deja actuar sin haber entrado', async () => {
    const host = await server.session('Eva');
    const code = await server.createRoom(host.token);
    const intruder = await TestPlayer.connect(server, code, await server.session('Intrusa'));
    intruder.send('game:start', {});
    expect((await intruder.next('error')).code).toBe('INVALID_STATE');
  });
});

it('limita los intentos masivos de códigos', async () => {
  const limited = await TestServer.start({ realLimits: true });
  try {
    const codes = await Promise.all(Array.from({ length: 80 }, async () => (await limited.api('GET', '/api/rooms/ABCDEF')).status));
    expect(codes.filter((c) => c === 429).length).toBeGreaterThanOrEqual(15);
  } finally {
    await limited.stop();
  }
});
