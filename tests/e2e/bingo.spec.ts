import { expect, test } from '@playwright/test';
import { openInvite, saveProfile } from './helpers';

test('Bingo no ofrece jugar solo', async ({ page }) => {
  await page.goto('./#/bingo');
  await expect(page.getByRole('link', { name: 'Crear una sala' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Jugar solo' })).toHaveCount(0);
  await expect(page.getByText('de 2 a 8 personas')).toBeVisible();
  await page.getByRole('link', { name: 'Estadísticas' }).click();
  await expect(page.getByText('En solitario')).toHaveCount(0);
});

test('Bingo en sala: mismas bolas, cartón propio y gana quien canta', async ({ page, browser }) => {
  test.skip(Boolean(process.env['E2E_BASE_URL']), 'Al ritmo real dura varios minutos');
  // Completar una línea puede pedir casi todas las bolas: 75 a 0,7 s.
  test.setTimeout(100_000);
  await page.goto('./#/crear/bingo');
  await saveProfile(page, 'Ana', 'Continuar');
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const guest = await openInvite(browser, (await page.getByTestId('room-code').textContent()) ?? '', 'Luis');
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  // Cantar sin tenerlo hace esperar.
  await page.getByRole('button', { name: '¡Bingo!' }).click();
  await expect(page.getByText('Todavía no hay bingo')).toBeVisible();
  await expect(page.getByRole('button', { name: '¡Bingo!' })).toBeDisabled();
  const cards = await Promise.all([page, guest].map((p) => p.getByTestId('card').textContent()));
  expect(cards[0]).not.toBe(cards[1]);
  await guest.getByText('Todas las que salieron').click();
  const claim = guest.getByRole('button', { name: '¡Bingo!' });
  const over = guest.getByRole('heading', { name: '¡Ganaste!' });
  const cells = guest.locator('[data-cell][aria-pressed="false"]');
  // Marca lo que va saliendo hasta completar la línea.
  while ((await guest.getByTestId('progress').textContent()) !== '5/5') {
    const called = new Set((await guest.locator('details dd').allTextContents()).join(' · ').split(' · '));
    for (const cell of await cells.evaluateAll((els) => els.map((e) => ({ id: (e as HTMLElement).dataset['cell'], n: e.textContent })))) {
      if (called.has(cell.n)) await guest.locator(`[data-cell="${cell.id}"]`).click();
    }
    await guest.waitForTimeout(150);
  }
  await expect(page.getByTestId('rival')).toContainText('5 de 5');
  await claim.click();
  await expect(over).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ganó Luis' })).toBeVisible();
  await expect(guest.getByText('Cantó bingo')).toBeVisible();
});
