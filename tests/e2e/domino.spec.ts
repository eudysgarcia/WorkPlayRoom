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
  await page.getByText('Rápido').click();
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
  await page.getByRole('button', { name: 'Ver la hoja' }).click();
  await expect(page.getByTestId('sheet')).toContainText(/1\. (Dominó|Tranque)/);
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();

  await page.getByRole('button', { name: 'Terminar' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByText('Dominó · En parejas · a 100')).toBeVisible();
  await page.goto('./#/estadisticas/domino');
  await expect(page.getByText('En parejas · a 100').first()).toBeVisible();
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
      let match = createMatch(`e${i}`, { mode: 'parejas', goal: 200, bonuses: true });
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
  await page.evaluate((state) => localStorage.setItem('domino:solitario', JSON.stringify({ state, version: 2 })), { prefs: { mode: 'parejas', goal: 200, bonuses: true, pace: 'rapido', theme: 'playa' }, game, outcome: null });
  await page.reload();
  await page.getByRole('link', { name: 'Continuar' }).click();
  await page.getByRole('button', { name: `Ficha ${TILES[tile]?.join('-')}`, exact: true }).click();
  await expect(page.getByText('¿Por dónde va la')).toBeVisible();
  const left = match.line[0]?.left;
  const before = await line(page);
  await page.getByRole('button', { name: `Por el ${left}`, exact: true }).click();
  await expect.poll(async () => (await line(page)).join(' ')).toContain(` ${before.join(' ')}`);
});

test('Dominó: los demás modos sientan a quien toca, y el americano y el mano a mano tienen pozo', async ({ page }) => {
  test.setTimeout(60_000);
  for (const [name, rivals, pozo] of [['Pintintín', 2, null], ['Todos contra todos', 3, null], ['Mano a mano', 1, 14], ['Americano', 3, 8]] as const) {
    await page.goto('./#/domino/solo');
    await page.getByRole('radio', { name }).check({ force: true });
    await page.getByRole('button', { name: 'Jugar', exact: true }).click();
    await expect(page.getByTestId('seat')).toHaveCount(rivals);
    if (pozo === null) await expect(page.getByTestId('pozo')).toHaveCount(0);
    else await expect(page.getByTestId('pozo')).toHaveText(`Pozo ${pozo}`);
    await expect(page.getByTestId('score')).toContainText('Tú');
    await expect.poll(async () => { await playOne(page); return (await line(page)).length; }, { timeout: 15_000 }).toBeGreaterThan(0);
  }
});

test('Dominó: la música se pide a YouTube solo al elegirla, y se pueden poner canciones propias', async ({ page }) => {
  const asked: string[] = [];
  await page.route(/youtube/, (route) => { asked.push(route.request().url()); return route.fulfill({ contentType: 'text/html', body: 'video' }); });
  await page.goto('./#/domino/solo');
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
  await page.getByRole('button', { name: 'Música', exact: true }).click();
  expect(asked).toEqual([]);
  await page.getByRole('button', { name: /^Nereyda/ }).click();
  const player = page.getByRole('region', { name: 'Música de la mesa' });
  await expect(player.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/1jlGPsNw0fw\?/);
  expect((await player.locator('iframe').boundingBox())?.height).toBeGreaterThanOrEqual(200);

  await player.getByRole('button', { name: 'Elegir canción' }).click();
  // Un WAV mínimo: medio segundo de silencio.
  const wav = Buffer.alloc(44 + 4000, 128);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + 4000, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write('data', 36); wav.writeUInt32LE(4000, 40);
  await page.locator('input[type=file]').setInputFiles([{ name: 'La mia.wav', mimeType: 'audio/wav', buffer: wav }]);
  await expect(player.getByTestId('song')).toHaveText('La mia');
  await expect(player.locator('iframe')).toHaveCount(0);
  await expect.poll(() => player.locator('audio').evaluate((a: HTMLAudioElement) => a.readyState)).toBeGreaterThan(1);
  await player.getByRole('button', { name: 'Quitar la música' }).click();
  await expect(player).toHaveCount(0);
});

test('Dominó en sala: la bachata del anfitrión suena para todos y cada quien la puede silenciar', async ({ page, browser }) => {
  await page.goto('./#/crear/domino');
  await saveProfile(page, 'Ana', 'Continuar');
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const guest = await openInvite(browser, (await page.getByTestId('room-code').textContent()) ?? '', 'Luis');
  // Un reproductor de mentira con la misma interfaz: anota qué se pide y avanza con el reloj.
  const fake = `(() => {
    window.YT = { Player: class {
      constructor(el, o) { this.id = o.videoId; this.from = o.playerVars.start; this.at = Date.now(); el.outerHTML = '<iframe title="video" height="200"></iframe>'; window.player = this; setTimeout(o.events.onReady, 50); }
      loadVideoById(v) { this.id = v.videoId; this.seekTo(v.startSeconds); }
      seekTo(s) { this.from = s; this.at = Date.now(); }
      getCurrentTime() { return this.from + (Date.now() - this.at) / 1000; }
      getPlayerState() { return 1; }
      playVideo() {} destroy() { window.player = null; }
    } };
    window.onYouTubeIframeAPIReady();
  })()`;
  for (const p of [page, guest]) await p.route(/youtube/, (route) => route.fulfill({ contentType: 'text/javascript', body: fake }));
  const heard = (p: Page) => p.evaluate(() => {
    const { player } = window as unknown as { player: { id: string; getCurrentTime: () => number } | null };
    return player && { id: player.id, second: player.getCurrentTime(), now: Date.now() };
  });
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();

  // Quien no es anfitrión no elige, y lo sabe.
  await guest.getByRole('button', { name: 'Música', exact: true }).click();
  await expect(guest.getByText('Cuando Ana ponga bachata, sonará aquí también.')).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Poner bachata' })).toHaveCount(0);
  await guest.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();

  await page.getByRole('button', { name: 'Música', exact: true }).click();
  await page.getByRole('button', { name: /^Nereyda/ }).click();
  await expect(async () => {
    const [a, b] = [await heard(page), await heard(guest)];
    expect(a?.id).toBe('1jlGPsNw0fw');
    expect(b?.id).toBe(a?.id);
    // La misma parte de la canción, descontando el tiempo entre las dos lecturas.
    expect(Math.abs((a?.second ?? 0) - (b?.second ?? 99) + ((b?.now ?? 0) - (a?.now ?? 0)) / 1000)).toBeLessThan(1);
  }).toPass({ timeout: 15_000 });

  const box = guest.getByRole('region', { name: 'Música de la mesa' });
  await box.getByRole('button', { name: 'Silenciar para mí' }).click();
  await expect(box).toHaveCount(0);
  expect(await heard(guest)).toBeNull();
  await expect(page.getByTestId('room-player')).toBeVisible();
  await guest.getByRole('button', { name: 'Música', exact: true }).click();
  await guest.getByRole('button', { name: 'Oír la de la sala' }).click();
  await expect.poll(async () => (await heard(guest))?.id).toBe('1jlGPsNw0fw');

  await page.getByRole('button', { name: 'Quitar la música para todos' }).click();
  await expect(box).toHaveCount(0);
  await expect(page.getByTestId('room-player')).toHaveCount(0);
});
