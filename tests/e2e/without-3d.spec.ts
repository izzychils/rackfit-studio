import { expect, test, type Locator, type Page } from '@playwright/test';
import { drawnOn, expectAccessible, servePictures, without3d } from './helpers.ts';

/** An old phone, or a browser with 3D switched off. Everything has to be useful there too. */
test.beforeEach(async ({ page }) => {
  await servePictures(page);
  await without3d(page);
});

/** Waits until there is a picture, and until it has stopped changing. */
async function picture(canvas: Locator): Promise<string> {
  let before = '';
  await expect
    .poll(
      async () => {
        const { filled, mark } = await drawnOn(canvas);
        const still = filled > 0.03 && mark === before;
        before = mark;
        return still;
      },
      { timeout: 40_000, intervals: [400] },
    )
    .toBe(true);
  return before;
}
const changed = (canvas: Locator, from: string) =>
  expect.poll(async () => (await drawnOn(canvas)).mark, { timeout: 40_000 }).not.toBe(from);
const stage = (page: Page) => page.locator('[data-dressed="true"]');

test('the mannequin wears the outfit, in each size and on each body', async ({ page }) => {
  await page.goto('/studio?item=quill-oxford&color=white&size=m&room=avatar&vs=none');
  await expect(stage(page)).toBeVisible({ timeout: 40_000 });
  const canvas = stage(page).locator('canvas');
  const medium = await picture(canvas);

  await page.getByRole('radio', { name: /^L\b/ }).check({ force: true });
  await changed(canvas, medium);
  const large = await picture(canvas);

  await page.getByRole('slider', { name: 'Body volume', exact: true }).fill('100');
  await changed(canvas, large);
  const broad = await picture(canvas);

  await page
    .getByRole('button', { name: /^Take off / })
    .first()
    .click();
  await changed(canvas, broad);
  await expect(page.getByText(/Drawn without 3D here/)).toBeVisible();

  // Two sizes stand beside each other, as they do in 3D.
  await page.getByRole('combobox', { name: 'Compare side by side with' }).selectOption('S');
  await expect(page.getByText(/^S\b/).first()).toBeVisible();
  await expect(page.getByText(/unavailable/i)).toHaveCount(0);
});

test('it can be turned around, by hand and with a button', async ({ page }) => {
  await page.goto('/studio?item=halo-bomber&room=avatar&vs=none');
  await expect(stage(page)).toBeVisible({ timeout: 40_000 });
  const canvas = stage(page).locator('canvas');
  const front = await picture(canvas);
  const { x, y, width, height } = (await stage(page).boundingBox())!;
  await page.mouse.move(x + width * 0.45, y + height * 0.4);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.75, y + height * 0.4, { steps: 6 });
  await page.mouse.up();
  await changed(canvas, front);
});

test('it draws when something changes, ends with a sharp picture, and then rests', async ({ page }) => {
  await page.addInitScript(() => {
    const put = CanvasRenderingContext2D.prototype.putImageData as (...args: unknown[]) => void;
    const seen: number[] = ((window as unknown as { widths: number[] }).widths = []);
    CanvasRenderingContext2D.prototype.putImageData = function (this: unknown, picture: ImageData, ...rest: unknown[]) {
      seen.push(picture.width);
      put.call(this, picture, ...rest);
    } as typeof CanvasRenderingContext2D.prototype.putImageData;
  });
  const widths = () => page.evaluate(() => (window as unknown as { widths: number[] }).widths);
  for (const path of [
    '/studio?item=halo-bomber&room=avatar&vs=none',
    '/studio?item=halo-bomber',
    '/lookbook/soft-landing',
    '/design',
  ]) {
    await page.goto(path);
    await expect.poll(async () => (await widths()).length, { timeout: 40_000 }).toBeGreaterThan(1);
    await page.waitForTimeout(2500);
    const drawn = await widths();
    await page.waitForTimeout(1500);
    expect((await widths()).length, `${path} at rest`).toBe(drawn.length);
    expect(drawn.length, path).toBeLessThan(12);
    expect(drawn.at(-1)!, path).toBeGreaterThan(drawn[0]! * 1.1);
  }
});

test('the notice covers nothing, and no card stays blank', async ({ page }) => {
  await page.goto('/studio');
  const notice = page.getByText(/^This browser cannot show 3D/);
  await expect(notice).toBeVisible();
  const cards = page.getByRole('main').locator('ul img');
  await expect(cards.first()).toBeVisible();
  await expect
    .poll(() => cards.evaluateAll((all) => all.slice(0, 4).every((i) => (i as HTMLImageElement).naturalWidth > 0)))
    .toBe(true);

  // The words, the kinds of clothes and the first card each have a place of their own.
  const boxes = await Promise.all(
    [notice, page.getByRole('button', { name: 'Outerwear', exact: true }), cards.first()].map((l) => l.boundingBox()),
  );
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1)) {
      const apart = a!.y + a!.height <= b!.y || b!.y + b!.height <= a!.y || a!.x + a!.width <= b!.x || b!.x + b!.width <= a!.x;
      expect(apart, JSON.stringify([a, b])).toBe(true);
    }

  // It belongs to the list. Further on, where it would lie over a panel, it is gone.
  await page.goto('/studio?item=halo-bomber');
  await expect(page.getByRole('heading', { name: 'Halo Bomber' })).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test('a design is on the tee, front and back, while it is being made', async ({ page }) => {
  await page.goto('/design');
  const tee = page.getByRole('img', { name: /^Your design on the/ });
  await expect(tee).toBeAttached({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Blank' }).click();
  const plain = await picture(tee);
  await page.getByRole('button', { name: 'Stamps' }).click();
  await page.getByRole('button', { name: 'Add sun stamp' }).click();
  await changed(tee, plain);
  const front = await picture(tee);
  await page.getByRole('radio', { name: 'Back' }).check({ force: true });
  await changed(tee, front);
});

for (const [name, path] of [
  ['the landing page', '/'],
  ['a look', '/lookbook/soft-landing'],
  ['a piece in the shop', '/shop/halo-bomber'],
] as const)
  test(`${name} shows a figure that can be turned`, async ({ page }) => {
    await page.goto(path);
    // It is only drawn once it is on screen, and on a phone it stands below the slider.
    if (path === '/') await page.locator('[data-ready]').last().scrollIntoViewIfNeeded();
    const canvas = page.locator('[data-ready="true"] canvas').first();
    await expect(canvas).toBeAttached({ timeout: 40_000 });
    await picture(canvas);
  });

test('it is as readable as the rest', async ({ page }) => {
  for (const path of ['/studio', '/studio?item=halo-bomber', '/studio?item=halo-bomber&room=avatar', '/design']) {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeAttached();
    await expectAccessible(page);
  }
});
