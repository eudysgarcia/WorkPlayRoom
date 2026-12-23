import { ERROR_MESSAGES } from '@sopa/shared';
import type { CreateRoomInput, ErrorCode, MultiplayerStats, Profile, RoomPreview, SessionResponse } from '@sopa/shared';
import { config } from './config';

export type ApiErrorCode = ErrorCode | 'NETWORK';

export class ApiError extends Error {
  constructor(readonly code: ApiErrorCode) {
    super(code === 'NETWORK' ? 'No pudimos conectar con el servidor. Revisa tu conexión.' : ERROR_MESSAGES[code]);
    this.name = 'ApiError';
  }
}

function toErrorCode(body: unknown): ErrorCode {
  const code = (body as { error?: { code?: string } } | null)?.error?.code;
  return code !== undefined && code in ERROR_MESSAGES ? (code as ErrorCode) : 'INTERNAL';
}

async function request<T>(method: string, path: string, options: { token?: string | undefined; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(config.apiUrl + path, {
      method,
      signal: AbortSignal.timeout(12_000),
      headers: {
        ...(options.body !== undefined && { 'content-type': 'application/json' }),
        ...(options.token && { authorization: `Bearer ${options.token}` }),
      },
      ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
    });
  } catch {
    throw new ApiError('NETWORK');
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(toErrorCode(body));
  return body as T;
}

export const api = {
  createSession: (profile: Profile) => request<SessionResponse>('POST', '/api/session', { body: profile }),
  updateSession: (token: string, profile: Profile) => request<Profile>('PUT', '/api/session', { token, body: profile }),
  createRoom: (token: string, input: CreateRoomInput) => request<{ code: string }>('POST', '/api/rooms', { token, body: input }),
  previewRoom: (code: string, token?: string) => request<RoomPreview>('GET', `/api/rooms/${encodeURIComponent(code)}`, { token }),
  stats: (token: string) => request<MultiplayerStats>('GET', '/api/me/stats', { token }),
};
