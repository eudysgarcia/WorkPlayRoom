import {
  createRoomSchema, DAILY_GAMES, dailySubmitSchema, gameIdSchema, profileSchema, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH, roomCodeSchema, WS_AUTH_PREFIX, WS_SUBPROTOCOL,
} from '@sopa/shared';
import type { Env } from './env';
import { isAllowedOrigin, preflight, withCors } from './http/cors';
import { errorResponse, HttpError, json, readBody } from './http/responses';
import { readRanking, startAttempt, submitAttempt } from './persistence/daily';
import { readStats } from './persistence/games';
import { authenticate, createSession, updateProfile } from './players/sessions';
import type { AuthenticatedPlayer } from './players/sessions';
import { PLAYER_HEADER, RoomObject } from './rooms/room-object';

export { RoomObject };

const MAX_CODE_ATTEMPTS = 5;

function randomRoomCode(): string {
  // Se descartan los bytes sobrantes para que todas las letras sean igual de probables.
  const limit = 256 - (256 % ROOM_CODE_ALPHABET.length);
  let code = '';
  while (code.length < ROOM_CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < limit && code.length < ROOM_CODE_LENGTH) code += ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length];
    }
  }
  return code;
}

async function limit(limiter: RateLimit, request: Request, scope: string): Promise<void> {
  const ip = request.headers.get('cf-connecting-ip') ?? 'desconocida';
  const { success } = await limiter.limit({ key: `${scope}:${ip}` });
  if (!success) throw new HttpError('RATE_LIMITED');
}

function bearer(request: Request): string | null {
  return /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? null;
}

async function requirePlayer(env: Env, token: string | null): Promise<AuthenticatedPlayer> {
  const player = await authenticate(env.DB, token);
  if (!player) throw new HttpError('UNAUTHORIZED');
  return player;
}

function parseCode(raw: string): string {
  const result = roomCodeSchema.safeParse(raw);
  // Un código mal formado no puede existir: misma respuesta que uno desconocido.
  if (!result.success) throw new HttpError('ROOM_NOT_FOUND');
  return result.data;
}

async function handleCreateRoom(request: Request, env: Env): Promise<Response> {
  await limit(env.CREATE_LIMITER, request, 'room');
  const player = await requirePlayer(env, bearer(request));
  const input = await readBody(request, createRoomSchema);
  for (let i = 0; i < MAX_CODE_ATTEMPTS; i++) {
    const code = randomRoomCode();
    if (await env.ROOMS.getByName(code).create(code, input, player)) return json({ code }, 201);
  }
  throw new HttpError('INTERNAL');
}

async function handlePreview(request: Request, env: Env, rawCode: string): Promise<Response> {
  await limit(env.LOOKUP_LIMITER, request, 'lookup');
  const code = parseCode(rawCode);
  const player = await authenticate(env.DB, bearer(request));
  const preview = await env.ROOMS.getByName(code).preview(player?.id ?? null);
  if (!preview) throw new HttpError('ROOM_NOT_FOUND');
  return json(preview);
}

async function handleSocket(request: Request, env: Env, rawCode: string): Promise<Response> {
  if (request.headers.get('upgrade') !== 'websocket') throw new HttpError('BAD_REQUEST');
  await limit(env.LOOKUP_LIMITER, request, 'socket');
  const code = parseCode(rawCode);
  const protocols = (request.headers.get('sec-websocket-protocol') ?? '').split(',').map((p) => p.trim());
  if (!protocols.includes(WS_SUBPROTOCOL)) throw new HttpError('UNSUPPORTED_VERSION');
  const token = protocols.find((p) => p.startsWith(WS_AUTH_PREFIX))?.slice(WS_AUTH_PREFIX.length) ?? null;
  const { id, nickname, avatar } = await requirePlayer(env, token);
  return env.ROOMS.getByName(code).fetch('https://room/ws', {
    headers: {
      upgrade: 'websocket',
      [PLAYER_HEADER]: encodeURIComponent(JSON.stringify({ id, nickname, avatar })),
    },
  });
}

async function handleDaily(request: Request, env: Env, name: string, action: string | undefined): Promise<Response> {
  const game = DAILY_GAMES.find((g) => g === name);
  if (!game || request.method !== (action ? 'POST' : 'GET')) return new Response(null, { status: 404 });
  await limit(env.LOOKUP_LIMITER, request, 'daily');
  const now = Date.now();
  // El ranking se puede mirar sin haber jugado nunca.
  if (!action) return json(await readRanking(env.DB, game, (await authenticate(env.DB, bearer(request)))?.id ?? null, now));
  const player = await requirePlayer(env, bearer(request));
  if (action === 'start') return json(await startAttempt(env.DB, game, player.id, now));
  const result = await submitAttempt(env.DB, game, player.id, await readBody(request, dailySubmitSchema), now);
  if (!result) throw new HttpError('INVALID_STATE');
  return json(result);
}

async function route(request: Request, env: Env): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  const room = /^\/api\/rooms\/([^/]{1,32})(\/ws)?$/.exec(pathname);
  const key = `${request.method} ${pathname}`;

  if (key === 'POST /api/session') {
    await limit(env.CREATE_LIMITER, request, 'session');
    return json(await createSession(env.DB, await readBody(request, profileSchema)), 201);
  }
  if (key === 'PUT /api/session') {
    await limit(env.LOOKUP_LIMITER, request, 'profile');
    const player = await requirePlayer(env, bearer(request));
    const profile = await readBody(request, profileSchema);
    await updateProfile(env.DB, player.id, profile);
    return json(profile);
  }
  if (key === 'GET /api/me/stats') {
    await limit(env.LOOKUP_LIMITER, request, 'stats');
    const player = await requirePlayer(env, bearer(request));
    // Sin parámetro, lo de siempre: las pestañas antiguas solo conocen Sopa Boba.
    const game = gameIdSchema.safeParse(searchParams.get('game') ?? 'sopa-boba');
    if (!game.success) throw new HttpError('BAD_REQUEST');
    return json(await readStats(env.DB, player.id, game.data));
  }
  const daily = /^\/api\/daily\/([a-z-]{1,20})(?:\/(start|submit))?$/.exec(pathname);
  if (daily) return handleDaily(request, env, daily[1] ?? '', daily[2]);
  if (key === 'POST /api/rooms') return handleCreateRoom(request, env);
  if (request.method === 'GET' && room?.[1]) {
    return room[2] ? handleSocket(request, env, room[1]) : handlePreview(request, env, room[1]);
  }
  return new Response(null, { status: 404 });
}

export default {
  async fetch(request, env): Promise<Response> {
    if (new URL(request.url).pathname === '/api/health') return json({ ok: true });
    const origin = request.headers.get('origin');
    // Los navegadores siempre envían Origin en peticiones cruzadas y en WebSocket.
    if (!isAllowedOrigin(env, origin)) return errorResponse('FORBIDDEN_ORIGIN');
    if (request.method === 'OPTIONS') return preflight(origin);
    let response: Response;
    try {
      response = await route(request, env);
    } catch (error) {
      if (!(error instanceof HttpError)) console.error('Error no controlado', error);
      response = errorResponse(error instanceof HttpError ? error.code : 'INTERNAL');
    }
    return response.status === 101 ? response : withCors(response, origin);
  },
} satisfies ExportedHandler<Env>;
