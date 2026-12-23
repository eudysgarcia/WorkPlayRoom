import { expect, test } from '@playwright/test';
import { createRoom, openInvite, readBoard, solve } from './helpers';

test('de la invitación a la revancha', async ({ page, browser }) => {
  const code = await createRoom(page, 'Ana');
  expect(code).toMatch(/^[2-9A-Z]{6}$/);
  const guest = await openInvite(browser, code, 'Luis');
  await expect(page.getByText('Luis', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Empezar partida' })).toBeDisabled();
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  const third = await openInvite(browser, code, 'Eva');
  await third.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(guest.getByRole('timer')).toBeVisible();

  const [mine, theirs] = await Promise.all([readBoard(page), readBoard(guest)]);
  expect(mine.words).toEqual(theirs.words);
  expect(mine.rows).not.toEqual(theirs.rows);

  await solve(guest, 2);
  const rival = page.getByTestId('rival').filter({ hasText: 'Luis' });
  await expect(rival).toContainText('2 de 5');
  await solve(guest);
  await expect(guest.getByText('¡Completaste el tablero')).toBeVisible();
  await expect(rival).toContainText('¡Terminó!');
  await solve(page);
  // Solo faltaba Eva: la partida acaba para todos y queda en último lugar.
  await expect(third.getByText('solo faltabas tú')).toBeVisible();
  await expect(page.getByText('solo faltaba Eva')).toBeVisible();
  await expect(page.getByTestId('result-row').last()).toContainText('Eva');
  await expect(guest.getByRole('heading', { name: '¡Ganaste!' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ganó Luis' })).toBeVisible();
  await expect(page.getByTestId('result-row').first()).toContainText('Luis');

  await guest.getByRole('button', { name: 'Revancha' }).click();
  await expect(page.getByText('Luis quiere la revancha.')).toBeVisible();
  await page.getByRole('button', { name: 'Revancha' }).click();
  await third.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  await expect(page.getByTestId('progress')).toHaveText('0/5');
  expect((await readBoard(page)).rows).not.toEqual(mine.rows);

  await guest.getByRole('button', { name: 'Salir' }).click();
  await guest.getByRole('dialog').getByRole('button', { name: 'Salir' }).click();
  await expect(guest.getByRole('link', { name: 'Crear una sala' })).toBeVisible();
  await guest.getByRole('link', { name: 'Estadísticas' }).click();
  await guest.getByText('En salas').click();
  await expect(guest.getByText('1.º de 3')).toBeVisible();
});

test('puntuación: los puntos vienen del servidor y se recuperan al recargar y al perder la red', async ({ page, browser, context }) => {
  const code = await createRoom(page, 'Ana', () => page.getByText('Puntuación', { exact: true }).click());
  const guest = await openInvite(browser, code, 'Luis');
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  const before = await readBoard(page);
  await solve(page, 2);
  await expect(page.getByTestId('progress')).toHaveText('2/5');
  const score = (await page.getByTestId('score').textContent()) ?? '';
  expect(Number(score)).toBeGreaterThanOrEqual(20);

  await page.reload();
  await expect(page.getByTestId('progress')).toHaveText('2/5');
  await expect(page.getByTestId('score')).toHaveText(score);
  expect((await readBoard(page)).rows).toEqual(before.rows);

  await context.setOffline(true);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // fuerza la comprobación de red
  await expect(page.getByText('Se cortó la conexión')).toBeVisible({ timeout: 20_000 });
  await expect(guest.getByTestId('rival')).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText('Se cortó la conexión')).toBeHidden({ timeout: 10_000 });
  await solve(page, 1);
  await expect(page.getByTestId('progress')).toHaveText('3/5');
  await expect(guest.getByTestId('rival')).toContainText('puntos');
});

test('unirse por código, errores claros y segunda pestaña', async ({ page, context }) => {
  const code = await createRoom(page, 'Ana');
  const second = await context.newPage();
  await second.goto('./#/unirse');
  await second.getByLabel('Código de la sala').fill('ABC');
  await second.getByRole('button', { name: 'Buscar sala' }).click();
  await expect(second.getByRole('alert')).toContainText('6 letras');
  await second.getByLabel('Código de la sala').fill('ZZZZZZ');
  await second.getByRole('button', { name: 'Buscar sala' }).click();
  await expect(second.getByRole('alert')).toContainText('No existe ninguna sala');
  await second.getByLabel('Código de la sala').fill(`https://x.test/WorkPlayRoom/#/room/${code}`);
  await second.getByRole('button', { name: 'Buscar sala' }).click();
  await expect(second.getByTestId('room-code')).toHaveText(code);
  await expect(page.getByRole('heading', { name: 'Seguiste en otra pestaña' })).toBeVisible();
  await second.goto('./#/room/ZZZZZZ');
  await expect(second.getByRole('heading', { name: 'Esa sala no existe' })).toBeVisible();
});

test('el anfitrión cambia la partida y puede expulsar', async ({ page, browser }) => {
  const code = await createRoom(page, 'Ana');
  const guest = await openInvite(browser, code, 'Luis');
  await expect(guest.getByRole('button', { name: 'Cambiar la partida' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cambiar la partida' }).click();
  await page.getByRole('dialog').getByText('Experto').click();
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(guest.getByText('15×15, 20 palabras')).toBeVisible();
  await page.getByRole('button', { name: 'Sacar a Luis' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sacar', exact: true }).click();
  await expect(guest.getByRole('heading', { name: 'No puedes entrar' })).toBeVisible();
});
