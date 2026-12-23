import { expect, test } from '@playwright/test';
import { drag, readBoard, solve } from './helpers';

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./#/sopa-boba');
  expect(errors).toEqual([]);
});

test('partida clásica completa, récord, estadísticas y repetir', async ({ page }) => {
  await page.getByRole('link', { name: 'Jugar solo' }).click();
  await page.getByText('Fácil', { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  await expect(page.getByTestId('progress')).toHaveText('0/5');
  await drag(page, { row: 0, col: 0 }, { row: 0, col: 1 }, 8); // fallo: no suma ni bloquea
  await expect(page.getByTestId('progress')).toHaveText('0/5');
  await solve(page, 2);
  await expect(page.getByTestId('progress')).toHaveText('2/5');

  const before = await readBoard(page);
  await page.reload(); // la partida se recupera tal cual
  await expect(page.getByTestId('progress')).toHaveText('2/5');
  expect((await readBoard(page)).rows).toEqual(before.rows);

  await solve(page);
  await expect(page.getByRole('heading', { name: '¡Tablero limpio!' })).toBeVisible();
  await expect(page.getByTestId('record')).toContainText('primer récord');
  await page.getByRole('button', { name: 'Jugar otra vez' }).click();
  expect((await readBoard(page)).rows).not.toEqual(before.rows);
  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByRole('heading', { name: 'Te faltaron' })).toBeVisible();
  await page.getByRole('link', { name: 'Volver a Sopa Boba' }).click();
  await page.getByRole('link', { name: 'Estadísticas' }).click();
  await expect(page.getByText('Clásica · Fácil')).toHaveCount(3); // récord + dos partidas
});

test('contrarreloj encadena tableros y termina a la hora', async ({ page }) => {
  await page.clock.install();
  await page.goto('./#/sopa-boba/solo');
  await page.getByText('Contrarreloj', { exact: true }).click();
  await page.getByText('Fácil', { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  const first = await readBoard(page);
  await solve(page);
  await expect(page.getByTestId('progress')).toHaveText('0/5');
  expect((await readBoard(page)).rows).not.toEqual(first.rows);
  await solve(page, 1);
  await page.clock.runFor(181_000);
  await expect(page.getByRole('heading', { name: '¡Se acabó el tiempo!' })).toBeVisible();
  await expect(page.locator('dd').nth(2)).toHaveText('6');
});

test('desafío diario: igual para todos y un solo intento', async ({ page, browser }) => {
  await page.getByRole('link', { name: 'Desafío diario' }).click();
  await page.getByRole('button', { name: 'Empezar' }).click();
  const other = await (await browser.newContext()).newPage();
  await other.goto('./#/sopa-boba/diario');
  await other.getByRole('button', { name: 'Empezar' }).click();
  expect((await readBoard(other)).rows).toEqual((await readBoard(page)).rows);
  await solve(page);
  await expect(page.getByRole('heading', { name: '¡Tablero limpio!' })).toBeVisible();
  await page.goto('./#/sopa-boba/diario');
  await expect(page.getByText('Ya jugaste')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Empezar' })).toHaveCount(0);
});

test('se puede jugar solo con el teclado', async ({ page }) => {
  await page.goto('./#/sopa-boba/solo');
  await page.getByText('Fácil', { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  const { rows, words } = await readBoard(page);
  const { findOccurrences } = await import('@sopa/engine');
  const hit = findOccurrences(rows, words[0] ?? '')[0];
  if (!hit) throw new Error();
  await page.getByTestId('board').focus();
  const press = async (key: string, n: number) => { for (let i = 0; i < n; i++) await page.keyboard.press(key); };
  await press('ArrowRight', 1); // sitúa el cursor en la primera celda
  await press('ArrowDown', hit.start.row);
  await press('ArrowRight', hit.start.col);
  await press('Enter', 1);
  await press('ArrowDown', hit.end.row - hit.start.row);
  await press('ArrowRight', hit.end.col - hit.start.col);
  await press('Enter', 1);
  await expect(page.getByTestId('progress')).toHaveText('1/5');
});

test('el tema oscuro se elige y se recuerda', async ({ page }) => {
  await page.getByRole('link', { name: 'Ajustes' }).click();
  await page.getByText('Oscura').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
