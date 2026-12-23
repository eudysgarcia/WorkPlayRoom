import { defineConfig, devices } from '@playwright/test';

/** Navegador en Docker (`pnpm browser`) para equipos sin las bibliotecas de Chromium. */
const wsEndpoint = process.env['PW_BROWSER_WS'];

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: process.env['CI'] ? 2 : 6,
  retries: process.env['CI'] ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 6_000 },
  reporter: [['line']],
  globalSetup: './tests/e2e/global-setup.ts',
  use: { baseURL: 'http://localhost:4173/SopaBoba/', locale: 'es-DO', actionTimeout: 6_000, trace: 'retain-on-failure', ...(wsEndpoint && { connectOptions: { wsEndpoint, exposeNetwork: '<loopback>' } }) },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] }, testIgnore: /touch/ },
    { name: 'movil', use: { ...devices['Pixel 7'] }, testMatch: /touch|layout/ },
    { name: 'tableta', use: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }, testMatch: /touch|layout/ },
  ],
  webServer: {
    command: 'pnpm --filter @sopa/web exec vite build --mode e2e --outDir dist-e2e && pnpm --filter @sopa/web exec vite preview --mode e2e --outDir dist-e2e --port 4173 --strictPort',
    url: 'http://localhost:4173/SopaBoba/',
    reuseExistingServer: false,
  },
});
