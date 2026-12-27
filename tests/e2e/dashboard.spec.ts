import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { addFromShop, fillDetails, naira, signUp, total } from './helpers.ts';

/** Looks around as made-up staff, which the shop allows while it has no lasting database. */
async function enterAs(page: Page, role: string): Promise<void> {
  await page.goto('/admin');
  await page.getByRole('button', { name: new RegExp(`^${role}`) }).click();
  await expect(page.getByRole('heading', { name: /^Hello/ })).toBeVisible();
}

async function buyOne(page: Page, state: string): Promise<string> {
  await addFromShop(page, 'market-tote', 'Market Tote');
  await page.goto('/checkout');
  await fillDetails(page, state);
  await page.getByRole('button', { name: 'Go to practice payment' }).click();
  await page.getByRole('button', { name: 'Pretend it was paid' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you, it is paid for' })).toBeVisible();
  return (await page.getByText(/^Order RF-/).textContent())!.replace('Order ', '');
}

test('a product goes from a draft to the shop, and its changes are on record', async ({ page }) => {
  await enterAs(page, 'Owner');
  await page.goto('/admin/products/new');
  // The form names every mistake at once.
  await page.getByRole('button', { name: 'Save as a draft' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();

  await page.getByLabel('Name', { exact: true }).fill('Dune Shirt');
  await page.getByLabel('Description').fill('A light shirt for hot afternoons.');
  await page.getByLabel('Material').fill('Linen');
  await page.getByLabel('Price in naira').fill('12,500');
  await page.getByLabel('Category').selectOption({ label: 'Tops' });
  await page.getByLabel('Colour name').fill('Sand');
  for (const [size, chest] of [
    ['S', '100'],
    ['M', '106'],
    ['L', '112'],
  ] as const)
    await page.getByLabel(`Chest of ${size}`).fill(chest);
  await page.getByRole('button', { name: 'Save as a draft' }).click();
  await expect(page).toHaveURL('/admin/products/dune-shirt');
  await expect(page.getByText(/it still needs a picture for every colour and some stock/)).toBeVisible();
  const publish = page.getByRole('button', { name: 'Publish it' });
  await expect(publish).toBeDisabled();
  expect((await page.request.get('/shop/dune-shirt')).status()).toBe(404);

  const picture = await sharp({ create: { width: 600, height: 700, channels: 4, background: '#c9a77a' } })
    .png()
    .toBuffer();
  await page.getByLabel('Picture of Sand').setInputFiles({ name: 'sand.png', mimeType: 'image/png', buffer: picture });
  await expect(
    page
      .getByRole('listitem')
      .filter({ has: page.getByLabel('Colour name') })
      .locator('img'),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expect(page.getByText(/it still needs some stock/)).toBeVisible();

  await page.getByRole('button', { name: 'Change stock of Sand, M' }).click();
  await page.getByLabel(/^How many to add/).fill('5');
  await page.getByRole('button', { name: 'Save the count' }).click();
  await expect(page.getByRole('row', { name: /Sand, M/ })).toContainText('5');
  await publish.click();
  await expect(page.getByText('In the shop')).toBeVisible();

  await page.goto('/shop?q=dune');
  await page.getByRole('link', { name: 'Dune Shirt' }).click();
  await expect(page.getByText('₦12,500').first()).toBeVisible();
  // Only M was counted in, so it is the one that can be bought.
  await expect(page.getByRole('radio', { name: 'S', exact: true })).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'M', exact: true })).toBeChecked();
  await expect(page.getByText('Only 5 left')).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Dune Shirt is in your cart.')).toBeVisible();

  await page.goto('/admin/audit');
  const record = page.getByRole('table');
  for (const what of ['Product created', 'Stock adjusted', 'Product published'])
    await expect(record.getByText(what).first()).toBeVisible();
});

test('a new delivery fee counts for new checkouts, and never for a placed order', async ({ page, browser }) => {
  const shopper = await (await browser.newContext()).newPage();
  const number = await buyOne(shopper, 'Kano');
  const fee = naira(await total(shopper, 'Delivery').textContent());
  const paid = await total(shopper, 'Paid').textContent();

  await enterAs(page, 'Store admin');
  await page.goto('/admin/delivery');
  await page.getByRole('button', { name: 'Edit Standard, 28 states' }).click();
  await page.getByLabel('Fee in naira').fill(String(fee + 750));
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(`₦${(fee + 750).toLocaleString('en')}`)).toBeVisible();

  await shopper.reload();
  expect(await total(shopper, 'Paid').textContent()).toBe(paid);
  await addFromShop(shopper, 'market-tote', 'Market Tote');
  await shopper.goto('/checkout');
  await fillDetails(shopper, 'Kano');
  await expect.poll(async () => naira(await total(shopper, 'Delivery').textContent())).toBe(fee + 750);

  // The order moves along, and the buyer sees it. A made-up member of staff never sees who the buyer is.
  await page.goto('/admin/orders');
  await page.getByRole('link', { name: number }).click();
  await expect(page.getByRole('heading', { name: number })).toBeVisible();
  await expect(page.getByText('ada@example.com')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start preparing it' }).click();
  await page.getByRole('button', { name: 'Hand it to the courier' }).click();
  await expect(page.getByRole('button', { name: 'Mark as delivered' })).toBeVisible();
  await shopper.goBack();
  await shopper.goBack();
  await expect(shopper.getByRole('heading', { name: 'It is on its way' })).toBeVisible();
  await shopper.context().close();
});

test('each role sees only its own pages, and the server agrees', async ({ page }) => {
  await enterAs(page, 'Fulfilment');
  const menu = page.getByRole('navigation').first();
  await expect(menu.getByRole('link', { name: 'Orders' })).toBeVisible();
  for (const name of ['Products', 'Delivery', 'Staff', 'Settings', 'Audit'])
    await expect(menu.getByRole('link', { name })).toHaveCount(0);
  await page.goto('/admin/staff');
  await expect(page.getByText(/cannot open Staff/)).toBeVisible();
  for (const path of ['staff', 'products', 'audit', 'delivery'])
    expect((await page.request.get(`/api/shop/admin/${path}`)).status(), path).toBe(403);
});

test('a shopper’s own account opens nothing', async ({ page }) => {
  await signUp(page);
  await expect(page.getByRole('heading', { name: 'Ada Obi' })).toBeVisible();
  await page.goto('/admin');
  await expect(page.getByText(/which is not a member of staff/)).toBeVisible();
  expect((await page.request.get('/api/shop/admin/orders')).status()).toBe(403);
});

test('every dashboard page is accessible and fits a phone', async ({ page }) => {
  // Ten pages, each read from top to bottom.
  test.slow();
  await enterAs(page, 'Owner');
  await page.setViewportSize({ width: 360, height: 740 });
  const order = '/orders?view=all';
  for (const path of [
    '',
    '/products',
    '/products/anchor-tee',
    '/products/new',
    '/categories',
    order,
    '/delivery',
    '/staff',
    '/audit',
    '/settings',
  ]) {
    await page.goto(`/admin${path}`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${path} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});
