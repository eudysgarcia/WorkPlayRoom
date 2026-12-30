import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { allEntries } from '@sopa/crossword-engine/bank';
import { exampleFor, STOP_CATEGORIES } from '@sopa/stop-game-engine';
import { openInvite, saveProfile } from './helpers';

const BANK = allEntries();
/** Lee las pistas en pantalla y las resuelve con el banco, como haría alguien que se las sabe. */
async function answers(page: Page): Promise<{ button: number; letters: string }[]> {
  const items = page.getByRole('region', { name: /Horizontales|Verticales/ }).getByRole('button');
  await expect(items.first()).toBeVisible();
  return (await items.allTextContents()).map((text, button) => {
    const [, clue, length] = /^\d+(.*) \((\d+)\)/.exec(text) ?? [];
    const entry = BANK.find((e) => e.clue === clue && e.answer.length === Number(length));
    if (!entry) throw new Error(`sin respuesta: ${text}`);
    return { button, letters: entry.answer };
  });
}
/** Playwright no conoce la tecla Ñ: se envía el mismo evento que manda un teclado español. */
async function press(page: Page, letter: string): Promise<void> {
  if (letter !== 'Ñ') return page.keyboard.press(letter);
  await page.evaluate(() => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ñ', bubbles: true, cancelable: true })));
}
async function solveCrossword(page: Page, count = Infinity): Promise<void> {
  const items = page.getByRole('region', { name: /Horizontales|Verticales/ }).getByRole('button');
  for (const { button, letters } of (await answers(page)).slice(0, count)) {
    await items.nth(button).click();
    const word = await page.locator('[data-cell].bg-pea, [data-cell].bg-mango').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset['cell'] ?? ''));
    // Al pulsar la pista, el cursor cae en la primera vacía; los cruces ya puestos no cambian al reescribirlos.
    const from = word.indexOf((await page.locator('[data-cell][aria-selected="true"]').getAttribute('data-cell')) ?? '');
    for (const letter of letters.slice(from)) await press(page, letter);
  }
}
const start = async (page: Page, game: string, ...options: string[]): Promise<void> => {
  await page.goto(`./#/${game}/solo`);
  for (const o of options) await page.getByText(o, { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
};

test('una partida guardada con el formato antiguo no rompe Suquika', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.setItem('suquika:solitario', JSON.stringify({
    version: 1, state: { prefs: { feedback: 'verify', autoNotes: false }, game: { id: 'viejo', level: 'facil', entries: {}, errors: 1, frozenUntil: 0 }, outcome: { level: 'facil' } },
  })));
  await page.reload();
  await page.goto('./#/suquika/solo/jugar');
  await expect(page.getByRole('heading', { name: 'Suquika en solitario' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Al verificar' })).toBeChecked();
});

test('el panel abre cada juego y se puede volver', async ({ page }) => {
  for (const [id, name] of [['sopa-boba', 'Sopa Boba'], ['suquika', 'Suquika'], ['cruzao', 'Cruzao'], ['termine', 'Termine'], ['bingo', 'Bingo'], ['quince', 'Quince'], ['domino', 'Dominó']] as const) {
    await page.goto('./');
    await page.getByTestId(`game-${id}`).getByRole('link', { name: 'Jugar ahora' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await page.getByRole('link', { name: 'WorkPlayRoom' }).click();
    await expect(page.getByTestId(`game-${id}`)).toBeVisible();
  }
});

test('Cruzao individual: escribir, deshacer, ayudas, recarga y resultado', async ({ page }) => {
  await start(page, 'cruzao');
  const [first] = await answers(page);
  if (!first) throw new Error();
  const progress = page.getByTestId('progress');
  await page.getByRole('region', { name: 'Horizontales' }).getByRole('button').first().click();
  await page.keyboard.press(first.letters[0] === 'X' ? 'y' : 'x');
  await expect(progress).toHaveText(/^1\//);
  await page.getByRole('button', { name: 'Ayuda', exact: true }).click();
  await page.getByRole('button', { name: /Comprobar la palabra/ }).click();
  await expect(page.getByText('Hay 1 letra equivocada')).toBeVisible();
  await expect(page.locator('[aria-label$="incorrecta"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(progress).toHaveText(/^0\//);
  await page.getByRole('region', { name: 'Horizontales' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'Ayuda', exact: true }).click();
  await page.getByRole('button', { name: /Revelar una letra/ }).click();
  await expect(progress).toHaveText(/^1\//);
  await page.reload();
  await expect(progress).toHaveText(/^1\//);
  await solveCrossword(page);
  await expect(page.getByRole('heading', { name: '¡Crucigrama resuelto!' })).toBeVisible();
  await expect(page.getByText('2 ayudas')).toBeVisible();
  await page.goto('./#/estadisticas/cruzao');
  await expect(page.getByText('8 de 8 palabras').first()).toBeVisible();
});

test('la Ñ se escribe en Cruzao y no se confunde con la N', async ({ page }) => {
  await start(page, 'cruzao');
  await page.getByRole('region', { name: 'Horizontales' }).getByRole('button').first().click();
  await press(page, 'Ñ');
  await expect(page.getByTestId('progress')).toHaveText(/^1\//);
  await expect(page.locator('[data-letter="Ñ"]')).toHaveCount(1);
});

test('Cruzao contrarreloj acaba solo y enseña lo que faltó', async ({ page }) => {
  await page.clock.install();
  await start(page, 'cruzao', 'Contrarreloj', '3 min');
  await expect(page.getByTestId('clock')).toHaveText('3:00');
  await page.clock.runFor(4000);
  await page.clock.runFor(181_000);
  await expect(page.getByRole('heading', { name: '¡Se acabó el tiempo!' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Las que faltaron' })).toBeVisible();
});

const sheet = async (page: Page, letter: string, pick = 0): Promise<void> => {
  for (const { id, label } of STOP_CATEGORIES) {
    const input = page.getByLabel(label);
    if (await input.count()) await input.fill(exampleFor(id, letter, pick) ?? '');
  }
};
const letterOf = async (page: Page): Promise<string> => {
  await expect(page.getByTestId('letter')).toHaveText(/^[A-ZÑ]$/);
  return (await page.getByTestId('letter').textContent()) ?? '';
};

test('Termine individual: exige la hoja completa y cada quien se pone los puntos', async ({ page }) => {
  await start(page, 'termine', 'Sin tiempo');
  const letter = await letterOf(page);
  await page.getByLabel('Animal').fill(letter === 'Z' ? 'abeja' : 'zorro');
  await expect(page.getByText(`Empieza por ${letter}`)).toBeVisible();
  await expect(page.getByRole('button', { name: '¡Terminé!' })).toBeDisabled();
  await sheet(page, letter);
  await page.getByLabel('Objeto').fill(`${letter}xyz`);
  await page.getByRole('button', { name: '¡Terminé!' }).click();
  // Nada se invalida por no estar en una lista.
  await expect(page.getByRole('button', { name: 'Guardar 600 puntos' })).toBeVisible();
  await page.getByRole('group', { name: `Puntos para ${letter}xyz` }).getByRole('button', { name: '25', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Guardar 525 puntos' }).click();
  await expect(page.getByTestId('score')).toHaveText('525');
});

test('una ronda de Termine guardada con el formato antiguo no rompe la pantalla', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.setItem('termine:solitario', JSON.stringify({
    version: 1, state: { prefs: { categories: ['animal', 'comida', 'objeto'], durationSec: 60 }, game: { id: 'x', letter: 'A', answers: [], startsAt: 1, categories: ['animal'], durationSec: 60 }, outcome: { answers: [{}] } },
  })));
  await page.reload();
  await page.goto('./#/termine/solo/resultado');
  await expect(page.getByRole('heading', { name: 'Termine en solitario' })).toBeVisible();
  await expect(page.getByRole('radio', { name: '60 s' })).toBeChecked();
});

async function room(page: Page, browser: Browser, game: string, setup: () => Promise<void> = async () => undefined): Promise<Page> {
  await page.goto(`./#/crear/${game}`);
  await saveProfile(page, 'Ana', 'Continuar');
  await setup();
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const guest = await openInvite(browser, (await page.getByTestId('room-code').textContent()) ?? '', 'Luis');
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  return guest;
}

test('Cruzao en sala: mismo tablero, avance ajeno y ganador', async ({ page, browser }) => {
  const guest = await room(page, browser, 'cruzao');
  expect(await answers(page)).toEqual(await answers(guest));
  await solveCrossword(guest, 1);
  await expect(guest.getByLabel('Resuelta', { exact: true })).toHaveCount(1);
  await expect(page.getByTestId('rival').filter({ hasText: 'Luis' })).toContainText('1 de 8');
  await expect(page.locator('[data-letter]')).toHaveCount(0);
  await guest.reload();
  await expect(guest.getByLabel('Resuelta', { exact: true })).toHaveCount(1);
  await solveCrossword(guest);
  await expect(guest.getByRole('heading', { name: '¡Ganaste!' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ganó Luis' })).toBeVisible();
});

test('Termine en sala sin tiempo: conteo a diez y puntos puestos entre todos', async ({ page, browser }) => {
  const guest = await room(page, browser, 'termine', async () => {
    await page.getByLabel('Categoría nueva').fill('Cosas de playa');
    await page.getByRole('button', { name: 'Añadir' }).click();
    await page.getByText('Sin tiempo', { exact: true }).click();
    await expect(page.getByText('Cuando alguien termina, a los demás les quedan')).toHaveCount(0);
  });
  const letter = await letterOf(page);
  expect(await letterOf(guest)).toBe(letter);
  await expect(page.getByLabel('Cosas de playa')).toBeEnabled();
  await expect(page.getByTestId('clock')).toHaveText('Sin tiempo');
  await guest.getByLabel('Animal').fill(`${letter}olt`);
  await sheet(page, letter);
  await page.getByLabel('Cosas de playa').fill(`${letter}renosa`);
  await page.getByRole('button', { name: '¡Terminé!' }).click();
  await expect(guest.getByText('¡Ana terminó!')).toBeVisible();
  await expect(guest.getByTestId('clock')).toHaveText(/^[1-3]$/);
  await expect(guest.getByText(`${letter}renosa`)).toHaveCount(0);
  await expect(guest.getByTestId('clock')).toHaveText('10', { timeout: 12_000 });
  await expect(guest.getByRole('heading', { name: '¿Cuánto vale cada una?' })).toBeVisible();

  const agree = (p: Page) => p.getByRole('button', { name: 'De acuerdo' });
  await expect(agree(page)).toBeDisabled();
  for (const group of await guest.getByRole('group', { name: /de Ana$/ }).all()) await group.getByRole('button', { name: '100', exact: true }).click();
  await page.getByRole('group', { name: `Puntos para ${letter}olt, de Luis` }).getByRole('button', { name: '50', exact: true }).click();
  await expect(guest.getByText('puntos de Ana')).toBeVisible();
  await agree(guest).click();
  await expect(agree(guest)).toBeDisabled();
  await page.getByRole('group', { name: `Puntos para ${letter}olt, de Luis` }).getByRole('button', { name: '25', exact: true }).click();
  await expect(agree(guest)).toBeEnabled(); // el cambio deshace el acuerdo
  for (const p of [page, guest]) await agree(p).click();
  await expect(page.getByTestId('score')).toHaveText('700');
  await expect(guest.getByTestId('score')).toHaveText('25');
  for (const p of [page, guest]) await p.getByRole('button', { name: 'Siguiente ronda' }).click();
  await expect(guest.getByTestId('round')).toHaveText('Ronda 2 de 5');
  await expect.poll(() => letterOf(page)).not.toBe(letter);
});

test('reto diario de Cruzao: intento oficial y puesto en el ranking', async ({ page }) => {
  await page.goto('./#/cruzao/diario');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await solveCrossword(page);
  await expect(page.getByTestId('daily-mine')).toContainText('vas en el puesto');
  await expect(page.getByTestId('ranking-row').filter({ hasText: '(tú)' })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('daily-mine')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Empezar' })).toHaveCount(0);
});

test('reto diario de Termine: se corrige en el servidor', async ({ page }) => {
  await page.goto('./#/termine/diario');
  await page.getByRole('button', { name: 'Empezar' }).click();
  await sheet(page, await letterOf(page));
  await page.getByRole('button', { name: '¡Terminé!' }).click();
  await expect(page.getByTestId('daily-mine')).toContainText('600 puntos');
});

test('Cruzao no repite pistas entre partidas seguidas y recupera las guardadas antes del banco grande', async ({ page }) => {
  const clues = async (): Promise<string[]> => {
    const items = page.getByRole('region', { name: /Horizontales|Verticales/ }).getByRole('button');
    await expect(items.first()).toBeVisible();
    return (await items.allTextContents()).map((t) => t.replace(/^\d+/, ''));
  };
  const seen: string[] = [];
  for (let i = 0; i < 3; i++) {
    await page.goto('./#/cruzao/solo');
    await page.getByRole('button', { name: 'Jugar', exact: true }).click();
    const now = await clues();
    expect(now.length).toBeGreaterThanOrEqual(7);
    expect(now.filter((c) => seen.includes(c))).toEqual([]);
    seen.push(...now);
  }
  // Una partida guardada con la versión 1 solo llevaba su identificador.
  await page.goto('./#/cruzao');
  await expect(page.getByRole('link', { name: 'Continuar' })).toBeVisible();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('cruzao:solitario') ?? '{}') as { state: { game: Record<string, unknown> }; version: number };
    delete saved.state.game['puzzle'];
    Object.assign(saved.state.game, { id: 'x', level: 'facil', theme: 'todos', letters: {} });
    localStorage.setItem('cruzao:solitario', JSON.stringify({ ...saved, version: 1 }));
  });
  await page.reload();
  await page.getByRole('link', { name: 'Continuar' }).click();
  expect((await clues()).join()).toContain('Ronronea y cae de pie');
});
