import { expect, test } from '@playwright/test';
import { findOccurrences } from '@sopa/engine';
import { point, readBoard } from './helpers';

test('arrastrar con el dedo selecciona y no desplaza la página', async ({ page }) => {
  await page.goto('./#/sopa-boba/solo');
  await page.getByText('Experto', { exact: true }).tap();
  await page.getByRole('button', { name: 'Jugar', exact: true }).tap();
  const { rows, words } = await readBoard(page);
  const cdp = await page.context().newCDPSession(page);
  for (const word of words.slice(0, 6)) {
    const hit = findOccurrences(rows, word)[0];
    if (!hit) throw new Error(word);
    const [a, b] = [await point(page, hit.start, rows.length), await point(page, hit.end, rows.length)];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
    for (const t of [0.3, 0.6, 1]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await expect(page.getByTestId('progress')).toHaveText('6/20');
  expect(await page.evaluate(() => scrollY)).toBe(0);
});
