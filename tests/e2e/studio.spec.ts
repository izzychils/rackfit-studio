import { expect, test, type Page } from '@playwright/test';
import { portrait, signedIn } from './helpers.ts';

const openPiece = async (page: Page, name: RegExp) => {
  const rack = page.getByRole('region', { name: /Rack|Shelf/ });
  // The same two steps as tapping: turn it, then open it.
  for (const label of [name, /^Open /]) {
    await rack.getByRole('listitem').getByRole('button', { name: label }).focus();
    await page.keyboard.press('Enter');
  }
};

test('one piece carries from the rack to the avatar to a photo', async ({ page }) => {
  await signedIn(page);
  await page.goto('/studio?rail=outerwear');
  await openPiece(page, /^Halo Bomber/);
  await expect(page.getByRole('heading', { name: 'Halo Bomber' })).toBeVisible();

  await page.getByRole('radio', { name: 'Ink' }).check({ force: true });
  await page.getByRole('button', { name: 'Try it on a body' }).click();
  await expect(page.getByRole('heading', { name: 'Your body' })).toBeVisible();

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
  await expect(page.getByText('This is a practice picture. Clothsy was not called.')).toBeVisible({ timeout: 30_000 });

  // Another colour must not borrow this result.
  await page.getByRole('radio', { name: 'Lilac' }).check({ force: true });
  await expect(page.getByText('This is a practice picture')).toBeHidden();

  await page.getByRole('button', { name: 'Remove my photo and results' }).click();
  await expect(page.getByText('gone from RackFit')).toBeVisible();
});

test('moving the body updates its chart and the fit, on the same garment', async ({ page }) => {
  await page.goto('/studio?item=anchor-tee&size=m&room=avatar&vs=none');
  const volume = page.getByRole('slider', { name: 'Body volume', exact: true });
  const chest = page.getByRole('textbox', { name: 'Chest or bust' });
  const beside = page.locator('[data-point="chest"] dd');
  await expect(volume).toBeVisible();
  const seen: { chest: string; beside: string | null; says: string | null }[] = [];
  for (const value of ['20', '60', '100']) {
    await volume.fill(value);
    await expect.poll(async () => `${await chest.inputValue()} cm`).toBe(await beside.textContent());
    seen.push({
      chest: await chest.inputValue(),
      beside: await beside.textContent(),
      says: await page.getByRole('status').filter({ hasText: /^M\./ }).textContent(),
    });
  }
  expect(Number(seen[0]!.chest)).toBeLessThan(Number(seen[1]!.chest));
  expect(Number(seen[1]!.chest)).toBeLessThan(Number(seen[2]!.chest));
  expect(new Set(seen.map((s) => s.says)).size).toBeGreaterThan(1);
  // It is still M, however large the body gets, until somebody asks for another size.
  await expect(page).toHaveURL(/size=m/);
  await expect(page.getByText('Approximate preview')).toBeVisible();
  await page.getByRole('button', { name: /^Wear .+ instead$/ }).click();
  await expect(page).not.toHaveURL(/size=m/);
});

test('a size that is too small is still shown, and says so', async ({ page }) => {
  await page.goto('/studio?item=halo-bomber&size=s&room=avatar&vs=m');
  await expect(page.getByText(/^S\. (May|Fits)/)).toBeVisible();
  await expect(page.getByText(/The picture is stretched/)).toBeVisible();
  await expect(page.getByText(/unavailable/i)).toHaveCount(0);
});

test('an outfit is built up piece by piece, and is still on after a reload and a visit elsewhere', async ({ page }) => {
  await signedIn(page);
  await page.goto('/studio?item=anchor-tee&color=iris&room=avatar&vs=none');
  const outfit = page.getByRole('region', { name: 'Your outfit' });
  const kinds = page.getByRole('group', { name: 'Kind of piece' });
  for (const [kind, piece] of [
    ['Bottoms', 'Ridge Cargo'],
    ['Shoes', 'Orbit Low'],
    ['Accessories', 'Signal Cap'],
  ] as const) {
    await kinds.getByRole('button', { name: kind }).click();
    await page
      .getByRole('region', { name: 'Change the piece' })
      .or(page.getByRole('complementary', { name: 'Change the piece' }))
      .getByRole('button', { name: new RegExp(`^${piece}`) })
      .click();
    await expect(page.getByRole('heading', { level: 1, name: piece })).toBeVisible();
  }
  const all = ['Anchor Tee', 'Ridge Cargo', 'Orbit Low', 'Signal Cap'];
  for (const name of all) await expect(outfit.getByText(name)).toBeVisible();
  await expect(outfit.getByText('Iris')).toBeVisible();

  await page.reload();
  for (const name of all) await expect(outfit.getByText(name)).toBeVisible();
  await page.goto('/design');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/studio?item=signal-cap&room=avatar&vs=none');
  for (const name of all) await expect(outfit.getByText(name)).toBeVisible();

  // One press puts all of it in the cart, and pressing again never doubles it.
  await page.getByRole('button', { name: 'Add outfit to cart' }).click();
  await expect(page.getByText('Everything is in your cart.')).toBeVisible();
  await page.goto('/cart');
  await expect(page.getByRole('listitem').filter({ has: page.getByRole('group', { name: /^How many/ }) })).toHaveCount(4);
  await expect(page.getByText(/^Iris, /)).toBeVisible();
});

test('a dress asks before it takes the place of a top and trousers', async ({ page }) => {
  await page.goto('/studio?item=anchor-tee&room=avatar&vs=none');
  const kinds = page.getByRole('group', { name: 'Kind of piece' });
  await kinds.getByRole('button', { name: 'Bottoms' }).click();
  await page
    .getByRole('button', { name: /^Ridge Cargo/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ridge Cargo' })).toBeVisible();
  await kinds.getByRole('button', { name: 'One-piece' }).click();
  await page.locator('#piece-switcher li button').first().click();
  const question = page.getByRole('dialog');
  await expect(question).toContainText(/Anchor Tee/);
  await question.getByRole('button', { name: 'Keep what I have on' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ridge Cargo' })).toBeVisible();
  await page.locator('#piece-switcher li button').first().click();
  await question.getByRole('button', { name: 'Yes, swap them' }).click();
  await expect(page.getByRole('region', { name: 'Your outfit' }).getByText('Anchor Tee')).toHaveCount(0);
});

test('one piece is swapped for another of a different kind without leaving the room', async ({ page }) => {
  await page.goto('/studio?item=orbit-low&room=avatar&vs=none');
  await expect(page.getByRole('heading', { name: 'Orbit Low' })).toBeVisible();
  await page.getByRole('group', { name: 'Kind of piece' }).getByRole('button', { name: 'Bottoms' }).click();
  await expect(page.locator('[data-dressed="true"]')).toBeVisible({ timeout: 40_000 });
  // On a slow connection the old trousers stay on for a while, and the page says why.
  await page.route(/ridge-cargo\.\w+\.man/, async (route) => {
    await new Promise((done) => setTimeout(done, 2500));
    await route.continue();
  });
  await page.getByRole('button', { name: /^Ridge Cargo/ }).click();
  await expect(page.getByText('Changing…')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ridge Cargo' })).toBeVisible();
  await expect(page).toHaveURL(/item=ridge-cargo.*room=avatar/);

  await expect(page.getByText('Changing…')).toHaveCount(0, { timeout: 30_000 });

  // The shoes stay on, and can be taken off.
  await page.getByRole('button', { name: 'Take off Orbit Low' }).click();
  await expect(page.getByRole('button', { name: 'Take off Orbit Low' })).toHaveCount(0);
});

test('a look from the lookbook is worn in the studio', async ({ page }) => {
  await page.goto('/lookbook/cold-start');
  await page.getByRole('link', { name: 'Wear it in the studio' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Summit Puffer' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Take off / })).toHaveCount(3);
});

test('a suggestion says whose body it is for', async ({ page }) => {
  await page.goto('/studio?item=halo-bomber&size=m&room=avatar&vs=xxl');
  await expect(page.getByText(/An estimate for this mannequin, not for you/)).toBeVisible();
  // And whose numbers the size chart holds.
  await expect(page.getByText(/^Not measured on a real piece\./)).toBeVisible();
  for (const [label, cm] of [
    ['Chest or bust', '98'],
    ['Waist', '84'],
    ['Shoulders', '45'],
  ] as const) {
    await page.getByRole('textbox', { name: label }).fill(cm);
    await page.keyboard.press('Enter');
  }
  await expect(page.getByText(/Based on the numbers you typed in/)).toBeVisible();
  expect(page.url()).not.toContain('84');
});

test('every tab changes what is on the rack', async ({ page }) => {
  await page.goto('/studio');
  for (const [tab, piece] of [
    ['Bottoms', /^Column Trouser, Stone/],
    ['Shoes', /^Orbit Low, Bone/],
    ['Accessories', /^Ribline Beanie, Iris/],
    ['Outerwear', /^Halo Bomber, Lilac/],
    ['Tops', /^Anchor Tee, Chalk/],
  ] as const) {
    await page.getByRole('button', { name: tab, exact: true }).click();
    await expect(page.getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('button', { name: piece })).toBeAttached();
    await expect(page.locator('canvas')).toBeVisible();
  }
});

test('the back button returns to the same place', async ({ page }) => {
  await page.goto('/studio?rail=bottoms');
  await openPiece(page, /^Drift Jean, Rinse/);
  await page.getByRole('button', { name: 'Try it on a body' }).click();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Try it on a body' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Rack' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bottoms' })).toHaveAttribute('aria-current', 'page');
});

test('shoes open from the shelf, and a foot length picks their size', async ({ page }) => {
  await page.goto('/studio?rail=shoes');
  await openPiece(page, /^Orbit Low, Bone/);
  await page.getByRole('textbox', { name: 'Your foot length' }).fill('270');
  await expect(page.getByText('EU 43 is cut for a foot 5 mm longer than yours.')).toBeVisible();
  await expect(page.getByText(/This compares length only/)).toBeVisible();
  await page.getByRole('button', { name: 'See it on the avatar' }).click();
  await expect(page.getByRole('button', { name: 'Whole outfit' })).toBeVisible();
});

test('everything works as a list, without 3D', async ({ page }) => {
  await page.goto('/studio');
  await page.getByRole('button', { name: 'List view' }).click();
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('button', { name: /Anchor Tee/ }).click();
  await expect(page.getByRole('img', { name: 'Anchor Tee in Chalk' })).toBeVisible();
  await page.getByRole('button', { name: 'Try it on a body' }).click();
  await expect(page.getByRole('heading', { name: 'Measurements' })).toBeVisible();
  const beside = page.getByRole('slider', { name: 'Body volume, beside the mannequin' });
  await expect(beside).toBeVisible();
  await page.getByRole('combobox', { name: 'Compare side by side with' }).selectOption('XXL');
  // It would stand in front of the first of the two.
  await expect(beside).toBeHidden();
  await expect(page.getByRole('status').filter({ hasText: /^M\..*XXL\./ })).toBeVisible();
});

test('a photo goes nowhere without an account, and trying ends when the day is used up', async ({ page }) => {
  const photo = { name: 'me.jpg', mimeType: 'image/jpeg', buffer: await portrait() };
  await page.goto('/studio?item=halo-bomber&room=photo');
  await page.getByLabel('Choose a photo').setInputFiles(photo);
  await expect(page.getByRole('heading', { name: 'Sign in to try it on your photo' })).toBeVisible();

  await signedIn(page);
  const says = (data: object) =>
    page.route('**/api/v1/photo-status', (route) =>
      route.fulfill({ json: { status: 'success', status_code: 200, message: 'Photo try-on status.', data } }),
    );
  await says({ mode: 'live', remaining: 0 });
  await page.reload();
  await page.getByLabel('Choose a photo').setInputFiles(photo);
  await expect(page.getByText('You have used all the photo try-ons for today. The avatar still works.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Send it/ })).toHaveCount(0);

  await page.unroute('**/api/v1/photo-status');
  await says({ mode: 'off', remaining: 0 });
  await page.reload();
  // The picture made on the device still works without Clothsy.
  await page.getByLabel('Choose a photo').setInputFiles(photo);
  await expect(page.getByText('AI photo try-on is not connected on this site yet.')).toBeVisible();
});

test('the photo room can be tried on our mannequin, which is never sent', async ({ page }) => {
  await signedIn(page);
  const sent: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && r.url().includes('/try-on') && sent.push(r.url()));
  await page.goto('/studio?item=halo-bomber&room=photo');
  await page.getByRole('button', { name: /Try it on our mannequin/ }).click();
  const preview = page.getByRole('group', { name: /^The mannequin with Halo Bomber/ });
  await expect(preview).toBeVisible({ timeout: 40_000 });
  await expect(preview.locator('img[src*="halo-bomber"]')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Whole body' })).toBeChecked();
  await expect(page.getByText(/there is nobody to make an AI picture of/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Send it/ })).toHaveCount(0);
  expect(sent).toEqual([]);
  // A photo of a person takes its place, and can be sent as before.
  await page.getByLabel('Choose a photo').setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await portrait() });
  await expect(page.getByRole('button', { name: /^Send it/ })).toBeVisible();
});

test('a body is only kept in the account when somebody says so', async ({ page }) => {
  await signedIn(page);
  const kept = async () =>
    ((await (await page.request.get('/api/v1/me/measurements')).json()) as { data: { measurements: unknown } }).data.measurements;
  await page.goto('/studio?item=anchor-tee&size=m&room=avatar&vs=none');
  await page.getByRole('textbox', { name: 'Chest or bust' }).fill('98');
  await page.keyboard.press('Enter');
  const save = page.getByRole('button', { name: 'Save to my account' });
  await expect(save).toBeEnabled();
  expect(await kept()).toBeNull();
  await save.click();
  await expect(page.getByRole('button', { name: 'Saved to your account' })).toBeVisible();
  expect(await kept()).toMatchObject({ chest: 98, measured: ['chest'] });

  await page.goto('/account');
  await expect(page.getByText('98 cm').first()).toBeVisible();
  await page.getByRole('button', { name: 'Delete my measurements' }).click();
  await expect(page.getByText(/^No measurements saved/)).toBeVisible();
  expect(await kept()).toBeNull();
});

test('a blocked camera still leaves a way forward', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await page.goto('/studio?item=halo-bomber&room=photo');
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
  await page.goto('/studio?item=halo-bomber&room=photo');
  await page.getByRole('button', { name: 'Open the camera' }).click();
  await expect(page.getByText('Find more light')).toBeVisible();
  await page.getByRole('radio', { name: 'On the avatar' }).check({ force: true });
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.every((t) => t.readyState === 'ended')),
    )
    .toBe(true);
});
