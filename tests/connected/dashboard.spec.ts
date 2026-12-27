import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { HELPER } from '../stand-in/state.ts';
import { addStudioPieces, reset, servePictures, signIn } from './stand-in.ts';

test.beforeEach(async ({ page }) => {
  await reset();
  await servePictures(page);
});

test('a wrong password is refused, and signing out closes the dashboard', async ({ page }) => {
  await signIn(page, { email: 'owner@rackfit.test', password: 'wrong' });
  await expect(page.getByText('Invalid email or password.')).toBeVisible();
  await signIn(page);
  await expect(page.getByRole('heading', { name: /^Hello/ })).toBeVisible();
  // The session lasts for this tab only, unless asked otherwise.
  await page.reload();
  await expect(page.getByRole('heading', { name: /^Hello/ })).toBeVisible();
  await page.getByRole('button', { name: /^Sign out/ }).click();
  await expect(page.getByLabel('Work email')).toBeVisible();
});

test('what an admin changes is what the shop shows', async ({ page }) => {
  await addStudioPieces(page);

  const price = page.getByRole('textbox', { name: 'Price of Halo Bomber in NGN' });
  await price.fill('48,500');
  await price.press('Enter');
  await expect(price).toHaveValue('48,500');
  await page.goto('/shop/halo-bomber');
  await expect(page.getByRole('main').getByText('₦48,500').first()).toBeVisible();
  await expect(page.getByText('sample price')).toHaveCount(0);

  // Hidden products leave the shop, their page and the studio.
  await page.goto('/admin/service/products');
  await page.getByRole('switch', { name: /^Halo Bomber/ }).click({ force: true });
  await expect(page.getByRole('switch', { name: /^Halo Bomber/ })).not.toBeChecked();
  await page.goto('/shop');
  await expect(page.getByText('38 pieces', { exact: true })).toBeVisible();
  expect((await page.goto('/shop/halo-bomber'))?.status()).toBe(404);
  await page.goto('/studio?item=halo-bomber');
  await expect(page.getByRole('region', { name: 'Rack' })).toBeVisible();
});

test('a helper cannot manage the team', async ({ page }) => {
  await signIn(page, HELPER);
  await expect(page.getByRole('heading', { name: /^Hello/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Team' })).toHaveCount(0);
});

test('every dashboard page is accessible and fits a phone', async ({ page }) => {
  await addStudioPieces(page);
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of ['', '/products', '/products/halo-bomber', '/products/new', '/try-ons', '/team', '/settings']) {
    await page.goto(`/admin/service${path}`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${path} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
