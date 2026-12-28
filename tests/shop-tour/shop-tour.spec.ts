import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import sharp from 'sharp';
import { buy, servePictures, signedIn } from '../e2e/helpers.ts';
import { OWNER } from '../stand-in/state.ts';

const FOLDER = resolve(import.meta.dirname, '../../public/assets/shop-tour');

/** Photographs the window with this part of the page at the top. */
async function take(page: Page, name: string, at?: Locator): Promise<void> {
  await page.waitForLoadState('networkidle');
  await at?.evaluate((element) => {
    window.scrollTo({ top: element.getBoundingClientRect().top + scrollY - 44, behavior: 'instant' });
  });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(600);
  await sharp(await page.screenshot({ caret: 'hide' }))
    .webp({ quality: 84 })
    .toFile(join(FOLDER, `${name}.webp`));
}

test('the dashboard has its picture taken', async ({ page, browser }) => {
  await mkdir(FOLDER, { recursive: true });
  const buyer = await (await browser.newContext({ baseURL: 'http://localhost:3210' })).newPage();
  await signedIn(buyer);
  const number = await buy(buyer, { product_id: 'halo-bomber', colour_id: 'lilac', size_id: 'm' });

  await servePictures(page);
  await page.goto('/admin');
  await page.getByLabel('Work email').fill(OWNER.email);
  await page.getByLabel('Password').fill(OWNER.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /^Hello/ })).toBeVisible();

  await page.goto('/admin/products');
  await expect(page.getByRole('link', { name: 'Halo Bomber' })).toBeVisible();
  await take(page, 'products');

  await page.goto('/admin/products/halo-bomber');
  const panel = (title: string) => page.getByRole('heading', { name: title, exact: true });
  await expect(panel('Sizes')).toBeVisible();
  await take(page, 'sizes', panel('Sizes'));
  await take(page, 'advice', panel('How far the advice can be trusted'));
  await take(page, 'stock', panel('Stock'));

  await page.goto('/admin/orders');
  await page.getByRole('link', { name: number }).click();
  await expect(page.getByRole('button', { name: 'It is on its way' })).toBeVisible();
  await take(page, 'order');
});
