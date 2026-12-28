import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { inPlace, slide } from '@sopa/fifteen-engine';
import type { Tiles } from '@sopa/fifteen-engine';
import { solve3x3 } from '../slide-solver';
import { openInvite, saveProfile } from './helpers';

async function readTiles(page: Page): Promise<number[]> {
  await expect(page.getByTestId('slide-board')).toBeVisible();
  const placed = await page.locator('[data-tile]').evaluateAll((els) => els.map((e) => [Number(e.getAttribute('data-tile')), Number(e.getAttribute('data-cell'))] as const));
  const tiles = Array<number>(placed.length + 1).fill(0);
  for (const [n, cell] of placed) tiles[cell] = n;
  return tiles;
}
async function tap(page: Page, tiles: Tiles, cells: readonly number[]): Promise<Tiles> {
  for (const cell of cells) {
    await page.locator(`[data-tile="${tiles[cell]}"]`).click();
    tiles = slide(tiles, 3, cell)?.tiles ?? tiles;
  }
  return tiles;
}

test('Quince individual: deslizar, teclado, recargar, continuar y récord', async ({ page }) => {
  await page.goto('./#/quince');
  await page.getByRole('link', { name: 'Jugar solo' }).click();
  await page.getByText('3×3', { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  const start = await readTiles(page);
  // Una flecha y su contraria dejan el tablero igual.
  const hole = start.indexOf(0);
  const [go, back] = hole % 3 < 2 ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  await page.keyboard.press(go ?? '');
  await expect(page.getByTestId('moves')).toHaveText('1');
  await page.keyboard.press(back ?? '');
  await expect(page.getByTestId('moves')).toHaveText('2');
  expect(await readTiles(page)).toEqual(start);

  const path = solve3x3(start);
  const half = await tap(page, start, path.slice(0, 4));
  await page.reload();
  expect(await readTiles(page)).toEqual(half);
  await page.goto('./#/quince');
  await page.getByRole('link', { name: 'Continuar' }).click();
  await tap(page, half, path.slice(4));
  await expect(page.getByRole('heading', { name: '¡Todo en orden!' })).toBeVisible();
  await expect(page.getByTestId('record')).toContainText('primer récord');
  await expect(page.getByText('8/8')).toBeVisible();
  await page.goto('./#/estadisticas/quince');
  await expect(page.getByText('Individual · 3×3').first()).toBeVisible();
});

test('Quince en sala: misma mezcla, avance del rival, corte de red y victoria', async ({ page, browser }) => {
  await page.goto('./#/crear/quince');
  await saveProfile(page, 'Ana', 'Continuar');
  await page.getByText('3×3', { exact: true }).click();
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const guest = await openInvite(browser, (await page.getByTestId('room-code').textContent()) ?? '', 'Luis');
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  const start = await readTiles(guest);
  expect(await readTiles(page)).toEqual(start);
  await expect(guest.locator('[data-tile="1"]')).toBeEnabled();
  const path = solve3x3(start);
  const half = await tap(guest, start, path.slice(0, 6));
  // Recién tocado, se recarga: los toques enviados siguen ahí.
  await guest.waitForTimeout(600);
  await guest.reload();
  expect(await readTiles(guest)).toEqual(half);
  await expect(guest.locator('[data-tile="1"]')).toBeEnabled();
  const almost = await tap(guest, half, path.slice(6, -1));
  await expect(page.getByTestId('rival')).toContainText(`${inPlace(almost)} de 8`);
  await tap(guest, almost, path.slice(-1));
  await expect(guest.getByRole('heading', { name: '¡Ganaste!' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ganó Luis' })).toBeVisible();
  await expect(guest.getByText('Tablero completo')).toBeVisible();
});

test('Quince 10×10: se desliza la fila entera, se guarda y se puede terminar', async ({ page }) => {
  await page.goto('./#/quince/solo');
  await page.getByText('10×10', { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  const start = await readTiles(page);
  expect(start).toHaveLength(100);
  // La otra punta de la fila del hueco: se deslizan todas las que haya en medio.
  const hole = start.indexOf(0);
  const row = hole - (hole % 10);
  const cell = hole % 10 < 5 ? row + 9 : row;
  await page.locator(`[data-tile="${start[cell]}"]`).click();
  const moved = slide(start, 10, cell);
  await expect(page.getByTestId('moves')).toHaveText(String(moved?.moved));
  await page.reload();
  expect(await readTiles(page)).toEqual(moved?.tiles);
  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByText('Quince · Individual · 10×10')).toBeVisible();
});
