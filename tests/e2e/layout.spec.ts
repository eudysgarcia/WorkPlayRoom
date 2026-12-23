import { expect, test } from '@playwright/test';

const ROUTES = ['', 'perfil', 'ajustes', 'solo', 'crear', 'unirse', 'estadisticas', 'diario', 'no-existe'];

test('ninguna pantalla se desborda a lo ancho', async ({ page }) => {
  // El apodo más largo admitido, para no depender del que toque al azar.
  await page.goto('./#/perfil');
  await page.getByLabel('Tu nombre').fill('WWWWWWWWWWWWWWWW');
  await page.getByRole('button', { name: 'Guardar' }).click();
  for (const width of [320, page.viewportSize()?.width ?? 390]) {
    await page.setViewportSize({ width, height: 740 });
    for (const route of ROUTES) {
      await page.goto(`./#/${route}`);
      await expect(page.locator('main h1, main h2').first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${route} a ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test('el tablero experto cabe entero en pantalla', async ({ page }) => {
  await page.goto('./#/solo');
  await page.getByText('Experto', { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  await page.waitForTimeout(300);
  const box = await page.getByTestId('board').boundingBox();
  const view = page.viewportSize();
  if (!box || !view) throw new Error();
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  expect(box.width / 15).toBeGreaterThan(20);
});

test('con movimiento reducido no hay lluvia de perlas y se puede jugar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#/solo');
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  await expect(page.getByTestId('board')).toBeVisible();
  const duration = await page.locator('button').first().evaluate((e) => getComputedStyle(e).transitionDuration);
  expect(parseFloat(duration)).toBeLessThan(0.001);
});
