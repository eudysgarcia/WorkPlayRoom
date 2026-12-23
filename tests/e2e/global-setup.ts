import { TestServer } from '../multiplayer/harness';

/** Backend real en el puerto con el que se compila la web de pruebas (.env.e2e). */
export default async function setup(): Promise<() => Promise<void>> {
  const server = await TestServer.start({ port: 8788, vars: { COUNTDOWN_MS: '1200' } });
  return () => server.stop();
}
