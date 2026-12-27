import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { addStudioPieces, reset, servePictures, set } from './stand-in.ts';

const portrait = () =>
  sharp({ create: { width: 900, height: 1200, channels: 3, background: '#b9a08a' } })
    .jpeg()
    .toBuffer();

async function sendPhoto(page: Page): Promise<void> {
  await page.goto('/studio?item=halo-bomber&room=photo');
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await portrait() });
  await page.getByRole('checkbox', { name: /18 or older/ }).check();
  await page.getByRole('checkbox', { name: /right to use/ }).check();
  await page.getByRole('button', { name: /Send it and try on/ }).click();
}

test.beforeEach(async ({ page }) => {
  await reset();
  await servePictures(page);
  await addStudioPieces(page);
});

test('a photo goes to the API and the picture comes back', async ({ page, context }) => {
  await set({ mode: 'live' });
  await sendPhoto(page);
  await expect(page.getByRole('img', { name: /Halo Bomber/ }).last()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('development stand-in')).toHaveCount(0);
  const session = (await context.cookies()).find((c) => c.name === 'rackfit');
  expect(session?.httpOnly).toBe(true);
  await page.getByRole('button', { name: 'Remove my photo and results' }).click();
  await expect(page.getByText('gone from RackFit')).toBeVisible();
});

test('being asked to slow down shows how long to wait', async ({ page }) => {
  await set({ next: { code: 'RATE_LIMITED', retryAfter: 20 } });
  await sendPhoto(page);
  await expect(page.getByText(/in \d+ s/)).toBeVisible();
});

test('with nothing left for today, the avatar is offered instead', async ({ page }) => {
  await set({ next: { code: 'QUOTA_REACHED' } });
  await sendPhoto(page);
  await expect(page.getByRole('button', { name: /avatar/i }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Try again/ })).toHaveCount(0);
});

test('with photo try-on switched off, the clothes are still laid over the photo on this device', async ({ page }) => {
  await set({ mode: 'off' });
  await page.goto('/studio?item=halo-bomber&room=photo');
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await portrait() });
  await expect(page.getByText('Approximate preview')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Send it/ })).toHaveCount(0);
});
