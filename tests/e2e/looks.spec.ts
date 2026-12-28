import { expect, test, type Page } from '@playwright/test';
import { naira } from './helpers.ts';

/** A look is one fixed outfit. Whatever was tried on before may not find its way into it. */
const LOOK = '/lookbook/soft-landing';
const outfit = (page: Page) => page.getByRole('region', { name: 'Your outfit' });
const names = async (page: Page) => (await outfit(page).locator('li strong').allTextContents()).sort();
const sum = async (page: Page) =>
  (await outfit(page).locator('li small').allTextContents()).reduce(
    (total, text) => total + naira(/₦[\d,]+/.exec(text)?.[0] ?? ''),
    0,
  );

/** Puts pieces on by hand, the way somebody who has been browsing would. */
async function browse(page: Page): Promise<string[]> {
  await page.goto('/studio?item=anchor-tee&color=iris&room=avatar&vs=none');
  for (const [kind, piece] of [
    ['Bottoms', 'Ridge Cargo'],
    ['Accessories', 'Signal Cap'],
  ] as const) {
    await page.getByRole('group', { name: 'Kind of piece' }).getByRole('button', { name: kind }).click();
    await page
      .getByRole('region', { name: 'Change the piece' })
      .or(page.getByRole('complementary', { name: 'Change the piece' }))
      .getByRole('button', { name: new RegExp(`^${piece}`) })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: piece })).toBeVisible();
  }
  return names(page);
}

test('a look is worn exactly as it is sold, whatever was on before', async ({ page }) => {
  await page.goto(LOOK);
  const main = page.getByRole('main');
  const promised = naira(
    /₦[\d,]+/.exec(
      (await main
        .getByText(/₦105,000/)
        .first()
        .textContent())!,
    )![0],
  );
  expect(promised).toBe(105_000);
  const own = await browse(page);

  await page.goto(LOOK);
  await page.getByRole('link', { name: 'Wear it in the studio' }).click();
  const question = page.getByRole('dialog', { name: 'Put on Soft Landing?' });
  await expect(question).toContainText('Anchor Tee');
  await question.getByRole('button', { name: 'Wear only this look' }).click();
  await expect(outfit(page).getByText(/just as it is in the lookbook/)).toBeVisible();
  expect(await sum(page)).toBe(promised);
  const look = await names(page);
  expect(look).toHaveLength(4);
  expect(look).not.toContain('Ridge Cargo');

  // The address names the look, so it is the same after a reload and for somebody it is sent to.
  await expect(page).toHaveURL(/look=soft-landing/);
  await page.reload();
  await expect(outfit(page).getByText(/just as it is in the lookbook/)).toBeVisible();
  expect(await names(page)).toEqual(look);
  const other = await (await page.context().browser()!.newContext()).newPage();
  await other.goto(page.url());
  await expect(outfit(other).getByText(/just as it is in the lookbook/)).toBeVisible();
  expect(await sum(other)).toBe(promised);
  await other.context().close();

  // And what was on before is one press away.
  await page.getByRole('button', { name: 'Put my own outfit back' }).click();
  await expect.poll(() => names(page)).toEqual(own);
});

test('a look is only mixed with an outfit when somebody asks for that', async ({ page }) => {
  await browse(page);
  await page.goto(LOOK);
  await page.getByRole('link', { name: 'Wear it in the studio' }).click();
  const question = page.getByRole('dialog', { name: 'Put on Soft Landing?' });
  await question.getByRole('button', { name: 'Not now' }).click();
  await expect(page).toHaveURL(LOOK);
  await page.getByRole('link', { name: 'Wear it in the studio' }).click();
  await question.getByRole('button', { name: 'Add it to my outfit' }).click();
  await expect(outfit(page).getByText('Signal Cap')).toBeVisible();
  // It is not the look any more, so it does not say that it is.
  await expect(outfit(page).getByText(/just as it is in the lookbook/)).toHaveCount(0);
});

test('nobody is asked anything when nothing was put on by hand', async ({ page }) => {
  await page.goto(LOOK);
  await page.getByRole('link', { name: 'Wear it in the studio' }).click();
  await expect(outfit(page).getByText(/just as it is in the lookbook/)).toBeVisible();
  expect(await sum(page)).toBe(105_000);
});
