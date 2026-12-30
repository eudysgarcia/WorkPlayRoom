import { expect, test } from '@playwright/test';
import { openInvite, saveProfile } from './helpers';

const ROUTES = [
  '', 'perfil', 'ajustes', 'sopa-boba', 'sopa-boba/solo', 'sopa-boba/diario', 'suquika', 'suquika/solo', 'suquika/solo/jugar', 'crear',
  'crear/suquika', 'cruzao', 'cruzao/solo', 'cruzao/solo/jugar', 'cruzao/diario', 'crear/cruzao', 'termine', 'termine/solo', 'termine/solo/jugar', 'termine/diario', 'crear/termine', 'bingo', 'crear/bingo', 'estadisticas/bingo', 'quince', 'quince/solo', 'quince/solo/jugar', 'crear/quince', 'estadisticas/quince', 'domino', 'domino/solo', 'crear/domino', 'estadisticas/domino', 'unirse', 'estadisticas', 'estadisticas/suquika', 'no-existe',
];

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
      // Los retos diarios terminan de pintarse cuando responde el servidor.
      if (/^(cruzao|termine)\/diario$/.test(route)) await expect(page.getByRole('heading', { name: 'Ranking de hoy' })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${route} a ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test('el tablero experto cabe entero en pantalla', async ({ page }) => {
  await page.goto('./#/sopa-boba/solo');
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
  await page.goto('./#/sopa-boba/solo');
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  await expect(page.getByTestId('board')).toBeVisible();
  const duration = await page.locator('button').first().evaluate((e) => getComputedStyle(e).transitionDuration);
  expect(parseFloat(duration)).toBeLessThan(0.001);
});

test('el sudoku y su teclado caben enteros en pantalla', async ({ page }) => {
  await page.goto('./#/suquika/solo');
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  await page.waitForTimeout(300);
  const [grid, pad] = [await page.getByTestId('sudoku').boundingBox(), await page.getByRole('button', { name: 'Notas', exact: true }).boundingBox()];
  const view = page.viewportSize();
  if (!grid || !pad || !view) throw new Error();
  expect(Math.abs(grid.width - grid.height)).toBeLessThan(2);
  expect(pad.y + pad.height).toBeLessThanOrEqual(view.height);
});

test('el crucigrama, la pista y el teclado caben en pantalla', async ({ page, isMobile }) => {
  await page.goto('./#/cruzao/solo');
  await page.getByText('Media', { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  await page.waitForTimeout(300);
  const last = isMobile ? page.getByRole('button', { name: 'Borrar letra' }) : page.getByTestId('clue');
  const [grid, end] = [await page.getByTestId('crossword').boundingBox(), await last.boundingBox()];
  const view = page.viewportSize();
  if (!grid || !end || !view) throw new Error();
  expect(grid.x + grid.width).toBeLessThanOrEqual(view.width);
  expect(end.y + end.height).toBeLessThanOrEqual(view.height);
});

test('la bola, el cartón y el botón de bingo caben en pantalla', async ({ page, browser }) => {
  await page.goto('./#/crear/bingo');
  await saveProfile(page, 'Ana', 'Continuar');
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const guest = await openInvite(browser, (await page.getByTestId('room-code').textContent()) ?? '', 'Luis');
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(page.getByTestId('card')).toBeVisible();
  const [card, button] = [await page.getByTestId('card').boundingBox(), await page.getByRole('button', { name: '¡Bingo!' }).boundingBox()];
  const view = page.viewportSize();
  if (!card || !button || !view) throw new Error();
  expect(card.x + card.width).toBeLessThanOrEqual(view.width);
  expect(Math.max(card.y + card.height, button.y + button.height)).toBeLessThanOrEqual(view.height);
});

test('el tablero de Quince cabe entero en pantalla y es cuadrado', async ({ page }) => {
  for (const [size, minTile] of [['3×3', 44], ['5×5', 44], ['10×10', 32]] as const) {
    await page.goto('./#/quince/solo');
    await page.getByText(size, { exact: true }).click();
    await page.getByRole('button', { name: 'Jugar', exact: true }).click();
    const [box, tile] = [await page.getByTestId('slide-board').boundingBox(), await page.locator('[data-tile="1"]').boundingBox()];
    const view = page.viewportSize();
    if (!box || !tile || !view) throw new Error();
    expect(Math.abs(box.width - box.height)).toBeLessThan(2);
    expect(box.x + box.width).toBeLessThanOrEqual(view.width);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height);
    expect(tile.width).toBeGreaterThanOrEqual(minTile);
  }
});

test('la mesa de Dominó, los rivales y las fichas propias caben en pantalla', async ({ page }) => {
  await page.goto('./#/domino/solo');
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  const hand = page.getByRole('group', { name: 'Tus fichas' });
  await expect(hand).toBeVisible();
  const [box, felt, tile] = [await hand.boundingBox(), await page.getByTestId('felt').boundingBox(), await hand.getByRole('button').first().boundingBox()];
  const view = page.viewportSize();
  if (!box || !felt || !tile || !view) throw new Error();
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  expect(felt.x + felt.width).toBeLessThanOrEqual(view.width);
  expect(tile.width).toBeGreaterThanOrEqual(40);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
