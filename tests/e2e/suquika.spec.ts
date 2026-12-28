import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { solveByLogic } from '@sopa/sudoku-engine';
import { openInvite, saveProfile } from './helpers';

/** Lee el tablero de la pantalla y lo resuelve razonando. */
async function readSudoku(page: Page): Promise<{ puzzle: string; open: { cell: number; digit: number }[] }> {
  const cells = page.getByTestId('sudoku').getByRole('gridcell');
  await expect(cells).toHaveCount(81);
  const puzzle = (await cells.evaluateAll((all) => all.map((c) => c.getAttribute('data-digit') ?? '0'))).join('');
  const { solution } = solveByLogic(puzzle);
  return { puzzle, open: [...puzzle].flatMap((d, cell) => (d === '0' ? [{ cell, digit: Number(solution?.[cell]) }] : [])) };
}
async function put(page: Page, cell: number, digit: number): Promise<void> {
  await page.locator(`[data-cell="${cell}"]`).click();
  await page.getByRole('group', { name: 'Poner un número' }).getByRole('button', { name: new RegExp(`^${digit},`) }).click();
}
async function fill(page: Page, count = Infinity): Promise<void> {
  const { open } = await readSudoku(page);
  for (const { cell, digit } of open.slice(0, count)) {
    await put(page, cell, digit);
    // Al acertar la última, la partida acaba y el tablero desaparece.
    await expect(page.locator(`[data-cell="${cell}"]:not([data-digit])`)).toHaveCount(0);
  }
}

test('el panel lleva a los juegos y admite un código', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'WorkPlayRoom' })).toBeVisible();
  await page.getByLabel('¿Tienes un código de sala?').fill('ABC');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toContainText('6 letras');
  await page.getByRole('link', { name: 'Sopa Boba', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Sopa Boba' })).toBeVisible();
  await page.getByRole('link', { name: 'WorkPlayRoom' }).click();
  await page.getByTestId('game-suquika').getByRole('link', { name: 'Jugar ahora' }).click();
  await page.getByRole('link', { name: 'Jugar solo' }).click();
  await expect(page.getByRole('heading', { name: 'Suquika en solitario' })).toBeVisible();
  await page.goto('./#/diario'); // enlace de antes de WorkPlayRoom
  await expect(page.getByRole('heading', { name: 'Desafío diario' })).toBeVisible();
});

const cellAt = (page: Page, cell: number) => page.locator(`[data-cell="${cell}"]`);
const play = async (page: Page, ...options: string[]): Promise<void> => {
  await page.goto('./#/suquika/solo');
  for (const option of options) await page.getByText(option, { exact: true }).click();
  await page.getByRole('button', { name: 'Jugar', exact: true }).click();
};
/** Una cifra equivocada que el teclado todavía ofrece. */
const wrongFor = (puzzle: string, digit: number, skip = 0): number => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== digit && puzzle.split(String(d)).length <= 8)[skip] ?? 0;

test('Suquika individual: notas, error, deshacer, recarga, pistas y récord', async ({ page }) => {
  await play(page);
  const { puzzle, open } = await readSudoku(page);
  const [a, b, c, d] = open;
  if (!a || !b || !c || !d) throw new Error();
  const lives = page.getByTestId('lives');

  await cellAt(page, b.cell).click();
  await page.keyboard.press('n');
  await page.keyboard.press(String(b.digit));
  await expect(cellAt(page, b.cell)).toHaveAttribute('aria-label', new RegExp(`notas ${b.digit}`));
  await page.keyboard.press('n');
  await expect(page.getByTestId('progress')).toHaveText('0/39');

  const wrong = wrongFor(puzzle, c.digit);
  await put(page, c.cell, wrong);
  await expect(lives).toHaveAttribute('data-left', '2');
  await expect(cellAt(page, c.cell)).toHaveAttribute('aria-label', /incorrecto/);
  await page.getByRole('button', { name: 'Deshacer' }).click(); // no devuelve la vida
  await expect(cellAt(page, c.cell)).toHaveAttribute('aria-label', /vacía/);
  await put(page, c.cell, wrong); // repetir el mismo error no gasta otra
  await expect(lives).toHaveAttribute('data-left', '2');
  await page.getByRole('button', { name: 'Borrar' }).click();

  await page.reload();
  await expect(lives).toHaveAttribute('data-left', '2');
  await expect(cellAt(page, b.cell)).toHaveAttribute('aria-label', new RegExp(`notas ${b.digit}`));

  await page.getByRole('button', { name: /^Pista/ }).click();
  await page.getByRole('button', { name: /Siguiente paso/ }).click();
  await expect(page.getByText(/Casilla única|Sitio único/)).toBeVisible();
  await cellAt(page, d.cell).click();
  await page.getByRole('button', { name: /^Pista/ }).click();
  await page.getByRole('button', { name: /Revelar la casilla/ }).click();
  await expect(cellAt(page, d.cell)).toHaveAttribute('data-digit', String(d.digit));
  await expect(page.getByRole('button', { name: 'Pista (1)' })).toBeVisible();

  await fill(page);
  await expect(page.getByRole('heading', { name: '¡Resuelto!' })).toBeVisible();
  await expect(page.getByText('Tablero completo')).toBeVisible();
  await expect(page.getByTestId('record')).toContainText('primer récord');
  await page.goto('./#/estadisticas/suquika');
  await expect(page.getByText('39 de 39 casillas')).toBeVisible();
});

test('al tercer error se acaba la partida', async ({ page }) => {
  await play(page, 'Extremo');
  const { puzzle, open } = await readSudoku(page);
  const [a] = open;
  if (!a) throw new Error();
  await cellAt(page, a.cell).click();
  for (let i = 0; i < 3; i++) await page.keyboard.press(String(wrongFor(puzzle, a.digit, i)));
  await expect(page.getByRole('heading', { name: 'Se acabaron las vidas' })).toBeVisible();
  await page.goto('./#/suquika/solo/jugar');
  await expect(page.getByRole('heading', { name: 'Se acabaron las vidas' })).toBeVisible(); // no se puede retomar
});

test('sin vidas: los errores se cuentan, la partida sigue y el récord va aparte', async ({ page }) => {
  await play(page, 'Sin vidas');
  const { puzzle, open } = await readSudoku(page);
  const [a] = open;
  if (!a) throw new Error();
  await expect(page.getByTestId('lives')).toHaveCount(0);
  await cellAt(page, a.cell).click();
  for (let i = 0; i < 5; i++) await page.keyboard.press(String(wrongFor(puzzle, a.digit, i)));
  await expect(page.getByTestId('mistakes')).toHaveText('5');
  await page.reload();
  await expect(page.getByTestId('mistakes')).toHaveText('5');
  await page.locator(`[data-cell="${a.cell}"]`).click();
  await page.getByRole('button', { name: 'Borrar' }).click();
  await fill(page);
  await expect(page.getByRole('heading', { name: '¡Resuelto!' })).toBeVisible();
  await expect(page.getByText('Individual · Fácil · sin vidas')).toBeVisible();
});

test('una partida guardada antes de poder elegir continúa con sus vidas', async ({ page }) => {
  await play(page);
  const { puzzle, open } = await readSudoku(page);
  await put(page, open[0]?.cell ?? 0, wrongFor(puzzle, open[0]?.digit ?? 0));
  await page.goto('./#/suquika');
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('suquika:solitario') ?? '') as { version: number; state: { prefs: { lives?: boolean }; game: { lives?: boolean } } };
    delete saved.state.prefs.lives;
    delete saved.state.game.lives;
    localStorage.setItem('suquika:solitario', JSON.stringify({ ...saved, version: 2 }));
  });
  await page.reload();
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.getByTestId('lives')).toHaveAttribute('data-left', '2');
});

test('con errores al verificar, nada delata el fallo hasta pedirlo', async ({ page }) => {
  await play(page, 'Al verificar');
  const { puzzle, open } = await readSudoku(page);
  const [a, b] = open;
  if (!a || !b) throw new Error();
  await cellAt(page, a.cell).click();
  await page.keyboard.press(String(wrongFor(puzzle, a.digit)));
  await cellAt(page, b.cell).click();
  await page.keyboard.press(String(b.digit));
  await expect(page.getByTestId('progress')).toHaveText('2/39');
  await expect(page.getByTestId('lives')).toHaveAttribute('data-left', '3');
  await page.getByRole('button', { name: 'Verificar' }).click();
  await expect(page.getByText('Hay 1 número equivocado')).toBeVisible();
  await expect(page.getByTestId('lives')).toHaveAttribute('data-left', '2');
  await page.getByRole('button', { name: 'Verificar' }).click(); // el mismo error no se cobra dos veces
  await expect(page.getByTestId('lives')).toHaveAttribute('data-left', '2');
});

test('contrarreloj: cuenta atrás, límite y sin pausa', async ({ page }) => {
  await page.clock.install();
  await play(page, 'Contrarreloj', '3 min');
  await expect(page.getByTestId('clock')).toHaveText('3:00');
  await page.clock.runFor(4000);
  const { open } = await readSudoku(page);
  await put(page, open[0]?.cell ?? 0, open[0]?.digit ?? 0);
  await expect(page.getByTestId('progress')).toHaveText('1/39');
  await page.goto('./#/suquika');
  await page.clock.runFor(60_000);
  await page.getByRole('link', { name: 'Continuar' }).click();
  await expect(page.getByTestId('clock')).toHaveText(/^1:5\d$/);
  await page.clock.runFor(120_000);
  await expect(page.getByRole('heading', { name: '¡Se acabó el tiempo!' })).toBeVisible();
});

test('Suquika en sala: mismo tablero, avance, ganador y estadísticas', async ({ page, browser }) => {
  await page.goto('./');
  await page.getByTestId('game-suquika').getByRole('link', { name: 'Jugar ahora' }).click();
  await page.getByRole('link', { name: 'Crear una sala' }).click();
  await saveProfile(page, 'Ana', 'Continuar');
  await expect(page.getByText('Sopa Boba')).toHaveCount(0); // cada juego, por su cuenta
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const code = (await page.getByTestId('room-code').textContent()) ?? '';
  const guest = await openInvite(browser, code, 'Luis');
  await expect(guest.getByText('Suquika', { exact: true })).toBeVisible();
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  const [mine, theirs] = await Promise.all([readSudoku(page), readSudoku(guest)]);
  expect(mine.puzzle).toBe(theirs.puzzle);

  await fill(page, 2);
  await expect(guest.getByTestId('rival')).toContainText('2 de 39');
  await fill(guest);
  await expect(guest.getByRole('heading', { name: '¡Ganaste!' })).toBeVisible();
  await expect(page.getByText('solo faltabas tú')).toBeVisible();
  await expect(page.getByTestId('result-row').last()).toContainText('2 de 39 casillas');
  await guest.getByRole('button', { name: 'Volver al inicio' }).click();
  await guest.getByRole('link', { name: 'Estadísticas' }).click();
  await guest.getByText('En salas').click();
  await expect(guest.getByText('1.º de 2')).toBeVisible();
});

test('Suquika en sala sin vidas: equivocarse no deja fuera a nadie', async ({ page, browser }) => {
  await page.goto('./#/crear/suquika');
  await saveProfile(page, 'Ana', 'Continuar');
  await page.getByText('Sin vidas', { exact: true }).click();
  await page.getByRole('button', { name: 'Crear sala' }).click();
  const guest = await openInvite(browser, (await page.getByTestId('room-code').textContent()) ?? '', 'Luis');
  await expect(guest.getByText('Sin vidas', { exact: true })).toBeVisible();
  await guest.getByRole('button', { name: 'Estoy listo' }).click();
  await page.getByRole('button', { name: 'Empezar partida' }).click();
  const { puzzle, open } = await readSudoku(guest);
  const [a] = open;
  if (!a) throw new Error();
  for (let i = 0; i < 4; i++) {
    await put(guest, a.cell, wrongFor(puzzle, a.digit, i));
    await expect(guest.getByTestId('mistakes')).toHaveText(String(i + 1));
  }
  await put(guest, a.cell, a.digit);
  await expect(page.getByTestId('rival')).toContainText('1 de 39');
});
