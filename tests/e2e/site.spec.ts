import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test('the landing page leads into the studio', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: /Order one size, not two/ })).toBeVisible();
  await page.getByRole('link', { name: 'Open the studio' }).first().click();
  await expect(page).toHaveURL('/studio');
  await expect(page.getByRole('region', { name: 'Rack' })).toBeVisible();
});

test('links from before the landing page still open the studio', async ({ page }) => {
  await page.goto('/?item=halo-bomber&color=ink');
  await expect(page).toHaveURL(/\/studio\?item=halo-bomber/);
  await expect(page.getByRole('radio', { name: 'Ink' })).toBeChecked();
});

test('the size finder picks a size for a chest, and carries it to the studio', async ({ page }) => {
  await page.goto('/');
  const finder = page.locator('#your-size');
  await expect(finder.getByRole('radio', { name: /^M\b.*Just right/ })).toBeChecked();
  await finder.getByRole('slider', { name: 'Your chest' }).fill('106');
  await expect(finder.getByRole('radio', { name: /^L\b/ })).toBeChecked();

  // Any size can be tried, also one that is too small.
  await finder.getByRole('radio', { name: /^S\b.*Too small/ }).check({ force: true });
  await expect(finder.getByRole('status')).toContainText('S is too small');
  await finder.getByRole('link', { name: /^Compare S and L/ }).click();
  await expect(page).toHaveURL(/item=halo-bomber.*size=s.*vs=l/);
});

test('search finds a piece by fabric, and says so when nothing matches', async ({ page }) => {
  await page.goto('/shop');
  const search = page.getByRole('searchbox', { name: 'Search the shop' });
  await search.fill('corduroy');
  await expect(page.getByText(/^1 piece for/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Canyon Cord' })).toBeVisible();
  await expect(page).toHaveURL(/q=corduroy/);
  await page.reload();
  await expect(search).toHaveValue('corduroy');

  await search.fill('submarine');
  await expect(page.getByRole('heading', { name: 'Nothing matches that' })).toBeVisible();
  await page.getByRole('button', { name: 'Show everything' }).click();
  await expect(page.getByText('37 pieces', { exact: true })).toBeVisible();
});

test('categories filter the shop', async ({ page }) => {
  await page.goto('/shop?category=shoes');
  await expect(page.getByRole('button', { name: /^Shoes/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('8 pieces')).toBeVisible();
});

test('a piece saved on its page waits in Saved, in the same colour', async ({ page }) => {
  await page.goto('/shop/atlas-varsity');
  await page.getByRole('radio', { name: 'Navy / Bone' }).check({ force: true });
  await page.getByRole('button', { name: 'Save Atlas Varsity' }).click();
  await page.getByRole('link', { name: 'Saved pieces, 1' }).click();
  await expect(page.getByRole('link', { name: 'Atlas Varsity' })).toHaveAttribute('href', /color=navy/);
  await page.reload();
  await page.getByRole('button', { name: 'Remove Atlas Varsity from saved' }).click();
  await expect(page.getByRole('heading', { name: 'Nothing saved yet' })).toBeVisible();
});

test('a piece goes from its page to the fitting room in the chosen size', async ({ page }) => {
  await page.goto('/shop/halo-bomber');
  await page.getByRole('radio', { name: 'L', exact: true }).check({ force: true });
  await page.getByRole('link', { name: 'Compare sizes on a body' }).click();
  await expect(page).toHaveURL(/size=l/);
  await expect(page.getByRole('heading', { name: 'Halo Bomber' })).toBeVisible();
});

test('a look lists its pieces and leads to each one', async ({ page }) => {
  await page.goto('/lookbook');
  await page.getByRole('link', { name: 'Market Run' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Market Run' })).toBeVisible();
  await page.getByRole('link', { name: 'Market Tote' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Market Tote' })).toBeVisible();
});

test('anyone can get past the demo sign-in, and the password is never kept', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Enter an email address')).toBeVisible();

  await page.getByRole('textbox', { name: 'Email' }).fill('ada@example.com');
  await page.getByLabel('Password').fill('not-a-real-one');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Ada' })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('not-a-real-one');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Continue as a guest' }).click();
  await expect(page).toHaveURL('/studio');
});

test('a design is drawn, undone and kept per side', async ({ page }) => {
  await page.goto('/design');
  const blank = page.getByText('Add some words, a stamp or a picture');
  // It opens on an example, and clears on request.
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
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
  await expect(page.getByText('Add some words, a stamp or a picture')).toBeVisible();
  await page.getByRole('radio', { name: 'Front' }).check({ force: true });
  await expect(page.getByText('Add some words, a stamp or a picture')).toBeHidden();

  // Undo has nothing left to take back here, and must not wipe what was drawn.
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Add some words, a stamp or a picture')).toBeHidden();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download artwork' }).click();
  expect((await download).suggestedFilename()).toBe('rackfit-tee-front.png');
});

test('an unknown address offers a way back', async ({ page }) => {
  for (const address of ['/nowhere', '/shop/not-a-piece']) {
    const response = await page.goto(address);
    expect(response?.status(), address).toBe(404);
    await expect(page.getByRole('main').getByRole('link', { name: 'Open the studio' })).toBeVisible();
    // One header, not the site's and another inside it.
    await expect(page.getByRole('banner')).toHaveCount(1);
  }
});
