import { boardProblems, directionBetween, findOccurrences, reverseLetters, wordPoints } from '@sopa/engine';
import { DIFFICULTY_PRESETS } from '@sopa/shared';
import type { MultiplayerStats, RoomPreview } from '@sopa/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sopaView, roomConfig, sleep, TestPlayer, TestServer } from './harness';

let server: TestServer;
beforeAll(async () => {
  server = await TestServer.start({ vars: { SCORE_DURATION_OVERRIDE_MS: '3000' } });
});
afterAll(() => server.stop());

describe.concurrent('sala', () => {
  it('se consulta por código, con minúsculas y guiones, y sin sesión', async () => {
    const host = await server.session('Ana', 3);
    const code = await server.createRoom(host.token);
    const res = await server.api('GET', `/api/rooms/${code.slice(0, 3).toLowerCase()}-${code.slice(3)}`);
    expect(await res.json()).toMatchObject({ code, hostName: 'Ana', players: 1, avatars: [3], status: 'WAITING', blocked: null } satisfies Partial<RoomPreview>);
    expect((await server.api('GET', '/api/rooms/ZZZZZZ')).status).toBe(404);
  });

  it('admite ocho y rechaza al noveno', async () => {
    const { code, players } = await server.lobby(8);
    expect(players[0]?.room?.players).toHaveLength(8);
    const ninth = await TestPlayer.connect(server, code, await server.session('Noveno'));
    ninth.send('room:join', {});
    expect((await ninth.next('error')).code).toBe('ROOM_FULL');
    await ninth.until((p) => p.closeCode === 4004);
  });

  it('una entrada simultánea de 12 personas nunca supera el máximo', async () => {
    const sessions = await Promise.all(Array.from({ length: 12 }, (_, i) => server.session(`P${i}`)));
    const code = await server.createRoom(sessions[0]?.token ?? '', { maxPlayers: 4 });
    const players = await Promise.all(sessions.map((s) => TestPlayer.connect(server, code, s)));
    players.forEach((p) => p.send('room:join', {}));
    await Promise.all(players.map((p) => p.until(() => p.room !== null || p.closeCode !== null)));
    expect(players.filter((p) => p.room !== null)).toHaveLength(4);
  });

  it('solo el anfitrión configura, expulsa e inicia', async () => {
    const { code, players: [host, guest] } = await server.lobby(2);
    if (!host || !guest) throw new Error();
    guest.send('room:update', { config: roomConfig({ size: 15 }) });
    guest.send('game:start', {});
    guest.send('room:kick', { playerId: host.id });
    await guest.next('error', 3);
    expect(guest.all('error').map((e) => e.code)).toEqual(['NOT_HOST', 'NOT_HOST', 'NOT_HOST']);

    host.send('room:update', { name: 'Nuevo nombre', config: roomConfig({ theme: 'animales' }) });
    await guest.until((p) => p.room?.name === 'Nuevo nombre' && p.room.config.game === 'sopa-boba' && p.room.config.theme === 'animales');

    host.send('room:kick', { playerId: guest.id });
    expect((await guest.next('room:closed')).reason).toBe('kicked');
    await guest.until((p) => p.closeCode === 4004);
    const again = await TestPlayer.connect(server, code, guest.session);
    again.send('room:join', {});
    expect((await again.next('error')).code).toBe('KICKED');
  });

  it('no inicia sin mínimo de jugadores ni con alguien sin marcar listo', async () => {
    const host = await server.session('Solo');
    const code = await server.createRoom(host.token);
    const a = await TestPlayer.join(server, code, host);
    a.send('game:start', {});
    expect((await a.next('error')).code).toBe('NOT_READY');
    await TestPlayer.join(server, code, await server.session('Otra'));
    a.send('game:start', {});
    expect((await a.next('error', 2)).code).toBe('NOT_READY');
  });

  it('transfiere el liderazgo si el anfitrión sale', async () => {
    const { players: [host, guest] } = await server.lobby(3);
    host?.send('room:leave', {});
    await guest?.until((p) => p.room?.hostId === guest.id && p.room.players.length === 2);
  });

  it('una segunda pestaña sustituye a la primera sin duplicar', async () => {
    const { code, players: [host, guest] } = await server.lobby(2);
    if (!host || !guest) throw new Error();
    await TestPlayer.join(server, code, guest.session);
    await guest.until((p) => p.closeCode === 4001);
    await sleep(100);
    expect(host.room?.players.map((p) => p.connected)).toEqual([true, true]);
  });
});

describe.concurrent('partida', () => {
  it('carrera de ocho: tableros distintos, válidos, sin solución filtrada; ganador, revancha y registro', async () => {
    const preset = DIFFICULTY_PRESETS.media;
    const { code, players } = await server.lobby(8, { difficulty: 'media', size: preset.size, wordCount: preset.wordCount, directions: [...preset.directions] });
    const [host, second] = players;
    if (!host || !second) throw new Error();
    host.send('game:start', {});
    const starts = (await Promise.all(players.map((p) => p.next('game:start')))).map((s) => ({ game: sopaView(s.game) }));

    expect(new Set(starts.map((s) => s.game.rows.join(''))).size).toBe(8);
    expect(new Set(starts.map((s) => s.game.startedAt)).size).toBe(1);
    expect(new Set(starts.map((s) => JSON.stringify(s.game.words))).size).toBe(1);
    for (const { game } of starts) {
      const placements = game.words.map((word) => {
        const hits = findOccurrences(game.rows, word.letters);
        expect(hits).toHaveLength(1);
        const hit = hits[0];
        if (!hit) throw new Error();
        // Un palíndromo (OSO) se lee igual en ambos sentidos: vale si alguno de los dos está permitido.
        const reversed = directionBetween(hit.end, hit.start);
        const flip = word.letters === reverseLetters(word.letters) && !preset.directions.includes(hit.direction) && reversed;
        return flip ? { word, start: hit.end, end: hit.start, direction: reversed } : { word, ...hit };
      });
      expect(boardProblems({ size: game.size, rows: game.rows, placements }, preset.directions)).toEqual([]);
      expect(Object.keys(game)).not.toContain('placements');
    }

    // Nadie puede entrar a mitad de partida.
    const late = await TestPlayer.connect(server, code, await server.session('Tarde'));
    late.send('room:join', {});
    expect((await late.next('error')).code).toBe('GAME_IN_PROGRESS');

    await second.finish();
    expect(await host.next('game:player-finished')).toMatchObject({ playerId: second.id, position: 1 });
    expect(host.room?.status).toBe('PLAYING');
    await Promise.all(players.filter((p) => p !== second).map((p) => p.finish()));
    const { results } = await host.next('game:results');
    expect(results.reason).toBe('completed');
    expect(results.rows[0]).toMatchObject({ playerId: second.id, position: 1, completed: true, found: 10, total: 10 });
    // La última persona no llega a completar: la partida se cierra sin esperarle.
    expect(results.rows.map((r) => r.completed)).toEqual([...Array<boolean>(7).fill(true), false]);
    expect(results.rows.at(-1)?.position).toBe(8);
    expect(results.rows.map((r) => r.elapsedMs)).toEqual(results.rows.map((r) => r.elapsedMs).sort((a, b) => a - b));

    // Lo único que otro jugador sabe de mí es el progreso.
    const leaked = JSON.stringify(host.events.filter((e) => e.type !== 'game:start' && e.type !== 'session:resume'));
    expect(leaked).not.toContain(second.game?.rows[0] ?? '!');

    // Persistido en D1.
    let stats: MultiplayerStats | null = null;
    for (let i = 0; i < 50 && !stats?.games; i++) {
      stats = (await (await server.api('GET', '/api/me/stats', undefined, second.session.token)).json()) as MultiplayerStats;
      await sleep(50);
    }
    expect(stats).toMatchObject({ games: 1, wins: 1, losses: 0, bestRaceMs: results.rows[0]?.elapsedMs });
    const lastRow = results.rows.at(-1);
    const last = players.find((p) => p.id === lastRow?.playerId);
    expect(await (await server.api('GET', '/api/me/stats', undefined, last?.session.token)).json()).toMatchObject({ games: 1, wins: 0, losses: 1 });

    // Revancha: la pide un invitado, la confirma el anfitrión.
    second.send('room:rematch', {});
    await host.until((p) => p.room?.players.find((x) => x.id === second.id)?.wantsRematch === true);
    expect(host.room?.status).toBe('FINISHED');
    host.send('room:rematch', {});
    await second.until((p) => p.room?.status === 'WAITING' && p.room.results === null);
    expect(second.room?.players).toHaveLength(8);
    expect(second.room?.players.find((p) => p.id === second.id)?.ready).toBe(true);
    players.slice(2).forEach((p) => p.send('player:ready', {}));
    await host.until((p) => p.room?.status === 'READY');
    host.send('game:start', {});
    const again = { game: sopaView((await second.next('game:start', 2)).game) };
    expect(again.game.rows).not.toEqual(starts[1]?.game.rows);
    const before = new Set(starts[0]?.game.words.map((w) => w.letters));
    expect(again.game.words.filter((w) => before.has(w.letters))).toEqual([]);
  });

  it('puntuación: calcula el servidor, no duplica, termina por tiempo', async () => {
    const { players: [host, guest] } = await server.lobby(2, { mode: 'score' });
    if (!host || !guest) throw new Error();
    host.send('game:start', {});
    await Promise.all([host.next('game:start'), guest.next('game:start')]);
    const words = host.solve();
    const [w1, w2] = words;
    if (!w1 || !w2) throw new Error();
    host.select(w1.start, w1.end);
    host.select(w1.start, w1.end); // duplicada
    host.select(w2.end, w2.start); // trazada al revés
    host.select({ row: 0, col: 0 }, { row: 1, col: 5 });
    host.select({ row: 14, col: 0 }, { row: 14, col: 5 });
    // El tablero del rival no vale en el propio.
    await host.next('game:select', 3);
    expect(host.all('game:select').map((e) => e.reason)).toEqual(['ALREADY_FOUND', 'NOT_ALIGNED', 'OUT_OF_BOUNDS']);
    const expected = wordPoints(w1.letters.length) + wordPoints(w2.letters.length);
    expect(host.all('game:word-found').at(-1)).toMatchObject({ score: expected, found: 2 });
    await guest.until((p) => p.all('game:progress').at(-1)?.players.find((x) => x.id === host.id)?.score === expected);

    const { results } = await guest.next('game:results');
    expect(results.reason).toBe('time');
    expect(results.rows.map((r) => [r.playerId, r.score, r.position])).toEqual([[host.id, expected, 1], [guest.id, 0, 2]]);
    host.select(words[2]?.start ?? w1.start, words[2]?.end ?? w1.end);
    expect((await host.next('game:select', 4)).reason).toBe('NOT_PLAYING');
  });

  it('reconexión: recupera tablero y progreso', async () => {
    const { code, players: [host, guest] } = await server.lobby(2);
    if (!host || !guest) throw new Error();
    host.send('game:start', {});
    await guest.next('game:start');
    await guest.finish(2);
    await guest.next('game:word-found', 2);
    guest.close();
    expect((await host.next('player:disconnected')).playerId).toBe(guest.id);
    const back = await TestPlayer.connect(server, code, guest.session);
    back.send('session:resume', {});
    const { room } = await back.next('session:resume');
    const { game } = back;
    expect(game?.rows).toEqual(guest.game?.rows);
    expect(game?.found).toHaveLength(2);
    expect(game?.startedAt).toBe(guest.game?.startedAt);
    expect(room.players).toHaveLength(2);
    await back.finish();
    expect(await host.next('game:player-finished')).toMatchObject({ playerId: back.id, position: 1 });
  });

  it('el anfitrión puede irse en plena partida sin detenerla', async () => {
    const { players: [host, a, b] } = await server.lobby(3);
    if (!host || !a || !b) throw new Error();
    host.send('game:start', {});
    await Promise.all([a.next('game:start'), b.next('game:start')]);
    host.send('room:leave', {});
    await a.until((p) => p.room?.hostId === a.id);
    expect(a.room?.status).toBe('PLAYING');
    await Promise.all([a.finish(), b.finish()]);
    const { results } = await b.next('game:results');
    expect(results.rows.at(-1)).toMatchObject({ playerId: host.id, abandoned: true, position: 3 });
  });

  it('diez salas simultáneas no se mezclan', async () => {
    const rooms = await Promise.all(Array.from({ length: 10 }, () => server.lobby(2)));
    rooms.forEach(({ players }) => players[0]?.send('game:start', {}));
    await Promise.all(rooms.flatMap(({ players }) => players.map((p) => p.next('game:start'))));
    await Promise.all(rooms.flatMap(({ players }) => players.map((p) => p.finish())));
    for (const { players } of rooms) {
      const { results } = (await players[0]?.next('game:results')) ?? {};
      expect(new Set(results?.rows.map((r) => r.playerId))).toEqual(new Set(players.map((p) => p.id)));
      expect(results?.rows.map((r) => r.completed)).toEqual([true, false]);
    }
  });
});
