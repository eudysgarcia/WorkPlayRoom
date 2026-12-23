import type { SessionResponse } from '@sopa/shared';
import { useProfile } from '../stores/profile';
import { api, ApiError } from './api';

let inFlight: Promise<SessionResponse> | null = null;

async function sync(): Promise<SessionResponse> {
  const { nickname, avatar, session, setSession } = useProfile.getState();
  if (session) {
    try {
      await api.updateSession(session.token, { nickname, avatar });
      return session;
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'UNAUTHORIZED') throw error;
    }
  }
  const created = await api.createSession({ nickname, avatar });
  setSession(created);
  return created;
}

/** Garantiza una credencial válida y el perfil al día en el servidor. Se crea solo al jugar en línea. */
export function ensureSession(): Promise<SessionResponse> {
  inFlight ??= sync().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
