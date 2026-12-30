import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { autoPlay, createMatch, legalMoves, TILES } from '@sopa/domino-engine';
import { openInvite, saveProfile } from './helpers';

/** Juega la primera ficha que se pueda. `false` si ahora no le toca. */
async function playOne(page: Page): Promise<boolean> {
  const tile = page.getByRole('group', { name: 'Tus fichas' }).locator('button:enabled').first();
  if (!(await tile.isVisible().catch(() => false))) return false;
  await tile.click({ timeout: 1000 }).catch(() => undefined);
  const side = page.getByRole('button', { name: /^Por el/ }).first();
  if (await side.isVisible().catch(() => false)) await side.click({ timeout: 1000 }).catch(() => undefined);
  return true;
}
const line = async (page: Page): Promise<string[]> => ((await page.getByTestId('line').getAttribute('data-line')) ?? '').split(' ').filter(Boolean);

test('Dominó individual: una mano completa, recarga, hoja y resultado', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./#/domino');
  await page.getByRole('link', { name: 'Jugar solo' }).click();
  await page.getByText('100 puntos').click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  await expect(page.getByTestId('seat')).toHaveCount(3);
  await expect.poll(async () => { await playOne(page); return (await line(page)).length; }).toBeGreaterThan(1);
  expect((await line(page))).toContain('6-6');

  await page.reload();
  expect((await line(page))).toContain('6-6');
  const next = page.getByRole('button', { name: /^(Siguiente mano|Ver resultado)$/ });
  await expect.poll(async () => { await playOne(page); return next.isVisible(); }, { timeout: 75_000, intervals: [150] }).toBe(true);
  // Las fichas de la mesa encajan una con otra, y la mano quedó anotada.
  const tiles = await line(page);
  tiles.slice(1).forEach((t, i) => expect(t[0]).toBe(tiles[i]?.at(-1)));
  await expect(page.getByTestId('sheet')).toContainText(/1\. (Dominó|Tranque)/);

  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByText('Dominó · Individual · a 100')).toBeVisible();
  await page.goto('./#/estadisticas/domino');
  await expect(page.getByText('Individual · a 100').first()).toBeVisible();
});

test('Dominó en sala: parejas, misma mesa, manos ocultas y abandono sin cortar la partida', async ({ page, browser }) => {
  await page.goto('./#/crear/domino');
  await saveProfile(page, 'Ana', 'Continuar');
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const guest = await openInvite(browser, (await page.getByTestId('room-code').textContent()) ?? '', 'Luis');
  // El anfitrión pone a Luis de frente, y Luis lo ve.
  await page.getByText('Luis', { exact: true }).last().click();
  await expect(guest.getByRole('heading', { name: 'Parejas' })).toBeVisible();
  await expect(guest.getByText(/^Ana\s*Luis$/)).toBeVisible();
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(guest.getByTestId('seat').filter({ hasText: 'Ana' })).toContainText('Tu frente');
  const hands = await Promise.all([page, guest].map((p) => p.getByRole('group', { name: 'Tus fichas' }).locator('[data-tile]').evaluateAll((els) => els.map((e) => e.getAttribute('data-tile')))));
  expect(hands[0]?.filter((t) => hands[1]?.includes(t))).toEqual([]);

  await expect.poll(async () => { await playOne(page); await playOne(guest); return (await line(page)).length; }, { timeout: 30_000, intervals: [150] }).toBeGreaterThanOrEqual(6);
  // Con la mesa quieta, las dos personas ven lo mismo.
  await expect(async () => expect(await line(guest)).toEqual(await line(page))).toPass();
  await guest.reload();
  await expect(guest.getByTestId('line')).toHaveAttribute('data-line', /6-6/);

  await guest.getByRole('button', { name: 'Salir' }).click();
  await guest.getByRole('dialog').getByRole('button', { name: 'Salir' }).click();
  await expect(page.getByTestId('seat').filter({ hasText: 'Luis' }).getByLabel('Juega la máquina')).toBeVisible();
  await expect(page.getByTestId('felt')).toBeVisible();
});

test('Dominó: con una ficha que sirve para las dos puntas se elige el lado', async ({ page }) => {
  // Primera mesa en la que a la persona le toca y tiene una ficha así.
  const find = () => {
    for (let i = 0; ; i++) {
      let match = createMatch(`e${i}`, { goal: 200, bonuses: true });
      while (!match.end) {
        const moves = match.turn === 0 ? legalMoves(match, 0) : [];
        const tile = moves.find((m) => m.end === 'left' && moves.some((o) => o.tile === m.tile && o.end === 'right'))?.tile;
        if (tile !== undefined) return { match, tile };
        match = autoPlay(match);
      }
    }
  };
  const { match, tile } = find();
  const game = { id: 'e', match, limitMs: null, startsAt: 0, playedMs: 0, resumedAt: null };
  await page.goto('./#/domino');
  await page.evaluate((state) => localStorage.setItem('domino:solitario', JSON.stringify({ state, version: 1 })), { prefs: { goal: 200, bonuses: true }, game, outcome: null });
  await page.reload();
  await page.getByRole('link', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: `Ficha ${TILES[tile]?.join('-')}`, exact: true }).click();
  await expect(page.getByText('¿Por dónde va la')).toBeVisible();
  const left = match.line[0]?.left;
  const before = await line(page);
  await page.getByRole('button', { name: `Por el ${left}`, exact: true }).click();
  await expect.poll(async () => (await line(page)).join(' ')).toContain(` ${before.join(' ')}`);
});
