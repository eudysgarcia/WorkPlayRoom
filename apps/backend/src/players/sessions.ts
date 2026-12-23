import type { Profile, SessionResponse } from '@sopa/shared';

export interface AuthenticatedPlayer extends Profile {
  id: string;
}

const TOKEN_PATTERN = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/;

async function hashSecret(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** El identificador es público; la credencial es `id.secreto` y solo se entrega aquí, una vez. */
export async function createSession(db: D1Database, profile: Profile): Promise<SessionResponse> {
  const playerId = crypto.randomUUID();
  const secret = randomSecret();
  await db
    .prepare('INSERT INTO players (id, nickname, avatar, token_hash, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(playerId, profile.nickname, profile.avatar, await hashSecret(secret), Date.now())
    .run();
  return { playerId, token: `${playerId}.${secret}` };
}

export async function authenticate(db: D1Database, token: string | null): Promise<AuthenticatedPlayer | null> {
  const match = token ? TOKEN_PATTERN.exec(token) : null;
  if (!match?.[1] || !match[2]) return null;
  return db
    .prepare('SELECT id, nickname, avatar FROM players WHERE id = ? AND token_hash = ?')
    .bind(match[1], await hashSecret(match[2]))
    .first<AuthenticatedPlayer>();
}

export async function updateProfile(db: D1Database, playerId: string, profile: Profile): Promise<void> {
  await db
    .prepare('UPDATE players SET nickname = ?, avatar = ? WHERE id = ?')
    .bind(profile.nickname, profile.avatar, playerId)
    .run();
}
