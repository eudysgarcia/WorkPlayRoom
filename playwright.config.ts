import { defineConfig, devices } from '@playwright/test';

/** Navegador en Docker (`pnpm browser`) para equipos sin las bibliotecas de Chromium. */
const wsEndpoint = process.env['PW_BROWSER_WS'];
/** Prueba un sitio ya publicado en vez de compilar y levantar todo en local. */
const liveUrl = process.env['E2E_BASE_URL'];

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env['CI'] ? 2 : 6,
  retries: process.env['CI'] ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 6_000 },
  reporter: [['line']],
  ...(!liveUrl && { globalSetup: './tests/e2e/global-setup.ts' }),
  use: { baseURL: liveUrl ?? 'http://localhost:4173/WorkPlayRoom/', locale: 'es-DO', actionTimeout: 6_000, trace: 'retain-on-failure', ...(wsEndpoint && { connectOptions: { wsEndpoint, exposeNetwork: '<loopback>' } }) },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] }, testIgnore: /touch/ },
    { name: 'movil', use: { ...devices['Pixel 7'] }, testMatch: /touch|layout/ },
    { name: 'tableta', use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }, testMatch: /touch|layout/ },
  ],
  ...(!liveUrl && {
    webServer: {
      command: 'pnpm --filter @sopa/web exec vite build --mode e2e --outDir dist-e2e && pnpm --filter @sopa/web exec vite preview --mode e2e --outDir dist-e2e --port 4173 --strictPort',
      url: 'http://localhost:4173/WorkPlayRoom/',
      reuseExistingServer: false,
    },
  }),
});
