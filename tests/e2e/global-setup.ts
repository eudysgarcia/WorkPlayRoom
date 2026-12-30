import { TestServer } from '../multiplayer/harness';

/** Backend real en el puerto con el que se compila la web de pruebas (.env.e2e). */
export default async function setup(): Promise<() => Promise<void>> {
  const server = await TestServer.start({ port: 8788, vars: { COUNTDOWN_MS: '1200', BINGO_BALL_OVERRIDE_MS: '700', DOMINO_PACE_OVERRIDE_MS: '250' } });
  return () => server.stop();
}
