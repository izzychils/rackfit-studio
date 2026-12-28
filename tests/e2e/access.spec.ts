import { expect, test } from '@playwright/test';
import { addFromShop, buy, expectAccessible, publishTee, send, servePictures, signedIn } from './helpers.ts';

const PAGES = [
  ['landing page', '/'],
  ['shop', '/shop'],
  ['product page', '/shop/halo-bomber'],
  ['lookbook', '/lookbook'],
  ['look', '/lookbook/soft-landing'],
  ['designer', '/design'],
  ['how it works', '/how-it-works'],
  ['about', '/about'],
  ['for shops', '/for-shops'],
  ['help', '/help'],
  ['saved', '/saved'],
  ['account', '/account'],
  ['sign-in', '/sign-in'],
  ['sign-up', '/sign-up'],
  ['email code', '/confirm-email'],
  ['forgotten password', '/forgot-password'],
  ['cart', '/cart'],
  ['checkout', '/checkout'],
  ['orders', '/orders'],
  ['payment check', '/payment/verify'],
  ['own designs', '/my-designs'],
  ['dashboard sign-in', '/admin'],
  ['privacy page', '/privacy'],
  ['rack', '/studio'],
  ['studio product', '/studio?item=halo-bomber'],
  ['avatar room', '/studio?item=halo-bomber&room=avatar'],
  ['photo room', '/studio?item=halo-bomber&room=photo'],
] as const;

test.beforeEach(async ({ page, viewport }) => {
  await servePictures(page);
  if (viewport!.width < 600) await page.setViewportSize({ width: 360, height: 740 });
});

for (const [name, path] of PAGES)
  test(`${name} has no accessibility violations and no sideways scroll`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeAttached();
    await expectAccessible(page);
  });

test('the pages of an account have none either', async ({ page }) => {
  test.slow();
  await signedIn(page);
  await buy(page, { product_id: 'market-tote', colour_id: 'natural', size_id: 'one-size' });
  const { orders } = (await (await page.request.get('/api/v1/orders')).json()).data as { orders: { id: string }[] };
  const tee = await publishTee(page, 'Read me aloud');
  await addFromShop(page, 'orbit-low', 'Orbit Low');
  for (const [path, heading] of [
    ['/cart', 'Your order'],
    ['/checkout', 'Where should it go?'],
    ['/orders', 'Your orders'],
    [`/orders/${orders[0]!.id}`, 'Thank you, it is paid for'],
    ['/account', 'Your details'],
    ['/my-designs', 'Read me aloud'],
    [`/lookbook/community/${tee}`, 'Read me aloud'],
    ['/studio?item=halo-bomber&room=photo', 'Halo Bomber'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
    await expectAccessible(page);
  }
});

test('keyboard focus is shown with a border or a fill, never an outline', async ({ page, viewport }) => {
  test.skip(viewport!.width < 600, 'the desktop header has every link in view');
  await page.goto('/shop');
  const look = () =>
    page.evaluate(() => {
      const { borderColor, backgroundColor, outlineColor, outlineStyle } = getComputedStyle(document.activeElement!);
      return { look: `${borderColor} ${backgroundColor}`, outline: `${outlineStyle} ${outlineColor}` };
    });
  const chip = page.getByRole('button', { name: /^Bottoms/ });
  const before = await chip.evaluate((e) => {
    const s = getComputedStyle(e);
    return `${s.borderColor} ${s.backgroundColor}`;
  });
  await page.getByRole('button', { name: /^Tops/ }).focus();
  await page.keyboard.press('Tab');
  await expect(chip).toBeFocused();
  await expect.poll(async () => (await look()).look).not.toBe(before);
  // Drawn only by Windows high-contrast mode, which repaints it.
  expect((await look()).outline).toMatch(/rgba\(0, 0, 0, 0\)$/);
});

test('the session is out of reach of scripts and of other sites', async ({ page, context, viewport }) => {
  test.skip(viewport!.width < 600, 'the same on every screen');
  await signedIn(page);
  const session = (await context.cookies()).filter((c) => c.name.startsWith('rackfit_'));
  expect(session.map((c) => c.name).sort()).toEqual(['rackfit_access', 'rackfit_refresh']);
  for (const cookie of session) expect(cookie).toMatchObject({ httpOnly: true, domain: 'localhost' });
  await page.goto('/');
  expect(await page.evaluate(() => document.cookie)).not.toContain('rackfit_');

  const line = { product_id: 'anchor-tee', colour_id: 'chalk', size_id: 'm', quantity: 1 };
  for (const headers of [{ origin: 'https://evil.example' }, {}] as Record<string, string>[])
    expect((await page.request.post('/api/v1/cart/items', { headers, data: line })).status()).toBe(403);
  await send(page, 'POST', '/cart/items', line);
});
