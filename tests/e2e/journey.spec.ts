import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';

const portrait = () =>
  sharp({ create: { width: 900, height: 1200, channels: 3, background: '#b9a08a' } })
    .jpeg()
    .toBuffer();

const openPiece = async (page: Page, name: RegExp) => {
  const rack = page.getByRole('region', { name: /Rack|Shelf/ });
  // The same two steps as tapping: turn it, then open it.
  for (const label of [name, /^Open /]) {
    await rack.getByRole('listitem').getByRole('button', { name: label }).focus();
    await page.keyboard.press('Enter');
  }
};

const expectAccessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
};

test('one piece carries from the rack to the avatar to a photo', async ({ page }) => {
  await page.goto('/');
  await openPiece(page, /^Halo Bomber/);
  await expect(page.getByRole('heading', { name: 'Halo Bomber' })).toBeVisible();

  await page.getByRole('radio', { name: 'Ink' }).check({ force: true });
  await page.getByRole('button', { name: 'Compare sizes on a body' }).click();

  // The two sizes the demo depends on, with the PRD's own numbers.
  await expect(page.getByText('Sits the way this cut is meant to')).toBeVisible();
  await expect(page.getByText(/Extra room at the .*chest/)).toBeVisible();
  await expect(page.getByText('XXL is cut 24 cm larger around the chest and 10 cm larger in length than M.')).toBeVisible();
  await page.getByRole('button', { name: /Chest.*\+10 cm/ }).click();
  await expect(page.getByText(/\+10 cm at the chest, inside the 8 to 14 cm/)).toBeVisible();

  await page.getByRole('radio', { name: 'On my photo' }).check({ force: true });
  await expect(page.getByRole('radio', { name: 'Ink' })).toBeChecked();

  await page.getByLabel('Choose a photo').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await portrait() });
  const send = page.getByRole('button', { name: /Send it and try on Ink/ });
  await expect(send).toBeDisabled();
  await page.getByRole('checkbox', { name: /18 or older/ }).check();
  await expect(send).toBeDisabled();
  await page.getByRole('checkbox', { name: /right to use/ }).check();
  await send.click();

  await expect(page.getByRole('heading', { name: /Sending your photo|Making your preview/ })).toBeVisible();
  await expect(page.getByText('This is a development stand-in. Clothsy was not called.')).toBeVisible({ timeout: 30_000 });

  // Another colour must not borrow this result.
  await page.getByRole('radio', { name: 'Lilac' }).check({ force: true });
  await expect(page.getByText('development stand-in')).toBeHidden();

  await page.getByRole('button', { name: 'Remove my photo and results' }).click();
  await expect(page.getByText('gone from RackFit')).toBeVisible();
});

test('a size that cannot go around the body is not drawn', async ({ page }) => {
  await page.goto('/?item=halo-bomber&size=s&room=avatar&vs=m');
  await expect(page.getByText('Preview unavailable')).toBeVisible();
  await expect(page.getByText(/Likely too tight at the/)).toBeVisible();
});

test('a suggestion appears only after real measurements', async ({ page }) => {
  await page.goto('/?item=halo-bomber&size=m&room=avatar&vs=xxl');
  await expect(page.getByText('For a size suggestion, add your shoulder, chest and waist below.')).toBeVisible();
  for (const [label, cm] of [
    ['Chest or bust', '98'],
    ['Waist', '84'],
    ['Shoulder', '45'],
  ] as const) {
    await page.getByRole('textbox', { name: label }).fill(cm);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByText(/By the measurements you entered, M sits/)).toBeVisible();
  expect(page.url()).not.toContain('84');
});

test('every tab changes what is on the rack', async ({ page }) => {
  await page.goto('/');
  for (const [tab, piece] of [
    ['Bottoms', /^Column Trouser, Stone/],
    ['Shoes', /^Orbit Low, Bone/],
    ['Accessories', /^Ribline Beanie, Iris/],
    ['Tops', /^Halo Bomber, Lilac/],
  ] as const) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await expect(page.getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('button', { name: piece })).toBeAttached();
    await expect(page.locator('canvas')).toBeVisible();
  }
});

test('the back button returns to the same place', async ({ page }) => {
  await page.goto('/?rail=bottoms');
  await openPiece(page, /^Drift Jean, Washed/);
  await page.getByRole('button', { name: 'Compare sizes on a body' }).click();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Compare sizes on a body' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Rack' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bottoms' })).toHaveAttribute('aria-current', 'page');
});

test('shoes open from the shelf and stay out of photo try-on', async ({ page }) => {
  await page.goto('/?rail=shoes');
  await openPiece(page, /^Orbit Low, Bone/);
  await expect(page.getByRole('button', { name: 'Try it on my photo' })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Your foot length' }).fill('270');
  await expect(page.getByText('EU 43 is cut for a foot 5 mm longer than yours.')).toBeVisible();
  await page.getByRole('button', { name: 'See it on the avatar' }).click();
  await expect(page.getByText('This shows the look only.')).toBeVisible();
});

test('everything works as a list, without 3D', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'List view' }).click();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('button', { name: /Field Overshirt/ }).click();
  await expect(page.getByRole('img', { name: 'Field Overshirt in Clay' })).toBeVisible();
  await page.getByRole('button', { name: 'Compare sizes on a body' }).click();
  await expect(page.getByText(/XXL is cut 24 cm larger/)).toBeVisible();
});

test('a blocked camera still leaves a way forward', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await page.goto('/?item=halo-bomber&room=photo');
  await page.getByRole('button', { name: 'Open the camera' }).click();
  await expect(page.getByText(/The camera is blocked for this site/)).toBeVisible();
  await page.getByRole('button', { name: 'Choose another way' }).click();
  await expect(page.getByRole('button', { name: 'Upload a photo' })).toBeEnabled();
});

test('the camera stops when the shopper leaves', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 640;
      canvas.getContext('2d')!.fillRect(0, 0, 480, 640);
      const stream = canvas.captureStream(10);
      (window as unknown as { tracks: MediaStreamTrack[] }).tracks = stream.getTracks();
      return stream;
    };
  });
  await page.goto('/?item=halo-bomber&room=photo');
  await page.getByRole('button', { name: 'Open the camera' }).click();
  await expect(page.getByText('Find more light')).toBeVisible();
  await page.getByRole('radio', { name: 'On the avatar' }).check({ force: true });
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.every((t) => t.readyState === 'ended')),
    )
    .toBe(true);
});

for (const [name, path] of [
  ['rack', '/'],
  ['product', '/?item=halo-bomber'],
  ['avatar room', '/?item=halo-bomber&room=avatar'],
  ['photo room', '/?item=halo-bomber&room=photo'],
  ['privacy page', '/privacy'],
] as const) {
  test(`${name} has no accessibility violations and no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto(path);
    await expect(page.getByRole('main')).toBeAttached();
    await page.waitForLoadState('networkidle');
    await expectAccessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}
