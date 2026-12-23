import { expect } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { findOccurrences, normalizeWord } from '@sopa/engine';
import type { Cell } from '@sopa/engine';

export async function readBoard(page: Page): Promise<{ rows: string[]; words: string[] }> {
  const board = page.getByTestId('board');
  await expect(board).toBeVisible();
  const letters = (await board.getByRole('gridcell').allTextContents()).join('');
  const size = Math.sqrt(letters.length);
  const rows = Array.from({ length: size }, (_, i) => letters.slice(i * size, (i + 1) * size));
  const items = page.getByRole('list', { name: 'Palabras por encontrar' }).locator('li[data-found="false"]');
  return { rows, words: (await items.allTextContents()).map(normalizeWord) };
}

export async function point(page: Page, cell: Cell, size: number): Promise<{ x: number; y: number }> {
  const box = await page.getByTestId('board').boundingBox();
  if (!box) throw new Error('tablero sin tamaño');
  return { x: box.x + ((cell.col + 0.5) * box.width) / size, y: box.y + ((cell.row + 0.5) * box.height) / size };
}

export async function drag(page: Page, start: Cell, end: Cell, size: number): Promise<void> {
  const [a, b] = [await point(page, start, size), await point(page, end, size)];
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
}

export async function solve(page: Page, count = Infinity): Promise<void> {
  const { rows, words } = await readBoard(page);
  for (const word of words.slice(0, count)) {
    const hit = findOccurrences(rows, word)[0];
    if (!hit) throw new Error(`${word} no está en el tablero`);
    await drag(page, hit.start, hit.end, rows.length);
    await page.waitForTimeout(60);
  }
}

export async function saveProfile(page: Page, name: string, button: string): Promise<void> {
  await page.getByLabel('Tu nombre').fill(name);
  await page.getByRole('button', { name: button }).click();
}

export async function createRoom(page: Page, name: string, setup?: () => Promise<void>): Promise<string> {
  await page.goto('./#/sopa-boba');
  await page.getByRole('link', { name: 'Crear una sala' }).click();
  await saveProfile(page, name, 'Continuar');
  await page.getByText('Fácil', { exact: true }).click();
  await setup?.();
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const code = await page.getByTestId('room-code').textContent();
  return code ?? '';
}

/** Otra persona, en un navegador limpio, abre el enlace de invitación. */
export async function openInvite(browser: Browser, code: string, name: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`./#/room/${code}`);
  await saveProfile(page, name, 'Entrar a la sala');
  await expect(page.getByRole('button', { name: 'Estoy listo' })).toBeVisible();
  return page;
}
