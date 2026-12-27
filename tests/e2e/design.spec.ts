import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
/** A point on the print area, given as shares of it. */
async function at(page: Page, x: number, y: number): Promise<[number, number]> {
  const canvas = page.locator('canvas.upper-canvas');
  await canvas.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const { x: left, y: top, width, height } = (await canvas.boundingBox())!;
  return [left + width * x, top + height * y];
}

test('a design is drawn, undone and kept per side', async ({ page }) => {
  await page.goto('/design');
  const blank = page.getByText('Add some words, a stamp or a picture');
  // It opens on an example, and clears on request.
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await expect(blank).toBeHidden();
  await page.getByRole('button', { name: 'Blank' }).click();
  await expect(blank).toBeVisible();
  await page.getByRole('button', { name: 'Stamps' }).click();
  await page.getByRole('button', { name: 'Add sun stamp' }).click();
  await expect(page.getByRole('group', { name: 'Ink' })).toBeVisible();
  await page.getByRole('button', { name: 'Words', exact: true }).click();
  await page.getByRole('textbox', { name: 'Words' }).fill('GOOD WEATHER');

  const picture = await sharp({ create: { width: 300, height: 200, channels: 3, background: '#3a7' } })
    .png()
    .toBuffer();
  await page.locator('input[type=file]').setInputFiles({ name: 'mine.png', mimeType: 'image/png', buffer: picture });
  await expect(page.getByRole('textbox', { name: 'Words' })).toBeHidden();

  // The back is its own sheet, and the front is still there afterwards.
  await page.getByRole('radio', { name: 'Back' }).check({ force: true });
  await expect(blank).toBeVisible();
  await page.getByRole('radio', { name: 'Front' }).check({ force: true });
  await expect(blank).toBeHidden();

  // Changing your mind quickly ends on the side you chose last.
  await page.evaluate(() => {
    for (const label of ['Back', 'Front'])
      document.querySelector<HTMLInputElement>(`input[value="${label.toLowerCase()}"]`)!.click();
  });
  await expect(page.getByRole('radio', { name: 'Front' })).toBeChecked();
  await expect(blank).toBeHidden();

  // It waits here for the next visit, also when the last change was a moment ago.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await expect(blank).toBeHidden();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download artwork' }).click();
  expect((await download).suggestedFilename()).toBe('rackfit-tee-front.png');
});

test('words snap to the middle, line up, and stay put when the window changes', async ({ page, viewport }) => {
  await page.goto('/design');
  await page.getByRole('button', { name: 'Blank' }).click();
  await page.getByRole('button', { name: 'Words', exact: true }).click();
  await page.getByRole('textbox', { name: 'Words' }).fill('HI');
  await page.getByRole('button', { name: 'Undo' }).isEnabled();
  for (const [name, value] of [
    ['Across', '40'],
    ['Down', '40'],
  ] as const) {
    await box(page, name).fill(value);
    await box(page, name).press('Enter');
  }

  const from = await at(page, 0.4, 0.4);
  const [x, y] = await at(page, 0.488, 0.488);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(x - 12, y - 12, { steps: 4 });
  await page.mouse.move(x, y, { steps: 4 });
  await page.mouse.up();
  await expect(box(page, 'Across')).toHaveValue('50');
  await expect(box(page, 'Down')).toHaveValue('50');

  await page.getByRole('button', { name: 'Left', exact: true }).click();
  await expect(box(page, 'Across')).not.toHaveValue('50');
  const left = await box(page, 'Across').inputValue();
  await page.setViewportSize({ width: viewport!.width - 40, height: viewport!.height });
  await expect(box(page, 'Across')).toHaveValue(left);

  await page.getByRole('button', { name: 'Undo' }).click();
  await page.mouse.click(...(await at(page, 0.5, 0.5)));
  await expect(box(page, 'Across')).toHaveValue('50');
});

test('the guides are only a guide: they never end up in the artwork', async ({ page }) => {
  await page.goto('/design');
  await page.getByRole('button', { name: 'Blank' }).click();
  await page.getByRole('button', { name: 'Words', exact: true }).click();
  const artwork = async () => {
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download artwork' }).click();
    const { data, info } = await sharp(await (await waiting).path())
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    // The corners and the edges have only guides near them.
    const alpha = (x: number, y: number) => data[(Math.floor(y) * info.width + Math.floor(x)) * 4 + 3]!;
    let marks = 0;
    for (let i = 0; i < 400; i++)
      marks += alpha((i / 400) * info.width, info.height * 0.1) + alpha(info.width * 0.1, (i / 400) * info.height * 0.3);
    return marks;
  };
  expect(await artwork()).toBe(0);
});

test('a design outside the print area is refused, and inside it is bought with its fee', async ({ page }) => {
  await page.goto('/design');
  await page.getByRole('button', { name: 'Blank' }).click();
  await page.getByRole('button', { name: 'Words', exact: true }).click();
  await box(page, 'Across').fill('97');
  await box(page, 'Across').press('Enter');
  await page.getByLabel(/I made this artwork/).check();
  const buy = page.getByRole('button', { name: 'Add to cart' });
  await buy.click();
  await expect(page.getByText(/outside the dashed box\. Move/)).toBeVisible();
  await page.getByRole('button', { name: 'Bring it inside' }).click();
  await buy.click();
  await expect(page.getByText('Your printed tee is in the cart')).toBeVisible();
  await page.goto('/cart');
  await expect(page.getByText('Your design', { exact: true })).toBeVisible();
  await expect(page.getByRole('term').filter({ hasText: 'Printing your designs' })).toBeVisible();
});
