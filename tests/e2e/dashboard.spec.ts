import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import { HELPER, OWNER } from '../stand-in/state.ts';
import {
  addFromShop,
  asOwner,
  buy,
  expectAccessible,
  HOME,
  naira,
  publishTee,
  send,
  servePictures,
  signedIn,
  total,
} from './helpers.ts';

/** The shop asks the API for its products once a minute. */
const WITHIN_A_MINUTE = { timeout: 95_000, intervals: [2_000, 5_000] };

async function enter(page: Page, who = OWNER): Promise<void> {
  await servePictures(page);
  await page.goto('/admin');
  await page.getByLabel('Work email').fill(who.email);
  await page.getByLabel('Password').fill(who.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /^Hello/ })).toBeVisible();
}

const shopper = async (page: Page, name?: string): Promise<{ page: Page; email: string }> => {
  const other = await (await page.context().browser()!.newContext()).newPage();
  return { page: other, email: await signedIn(other, name) };
};

test('a product is made, gets a picture and stock, and is in the shop within a minute', async ({ page }) => {
  test.setTimeout(180_000);
  const name = `Dune Shirt ${crypto.randomUUID().slice(0, 4)}`;
  const id = name.toLowerCase().replaceAll(' ', '-');
  await enter(page);
  await page.goto('/admin/products/new');
  // The form names every mistake at once.
  await page.getByRole('button', { name: 'Save and add pictures' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();

  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Description').fill('A light shirt for hot afternoons.');
  await page.getByLabel('Material').fill('Linen');
  await page.getByLabel('Price in naira').fill('12,500');
  await page.getByLabel('Name of colour 1').fill('Sand');
  for (const [size, chest] of [
    ['S', '100'],
    ['M', '106'],
    ['L', '112'],
  ] as const)
    await page.getByLabel(`Chest of ${size}`, { exact: true }).fill(chest);
  // It says what fit advice would still need, as it is being typed.
  await page.getByRole('checkbox', { name: /^Fit advice/ }).check();
  await expect(page.getByText(/Mark the points that decide/)).toBeVisible();
  await page.getByLabel('Chest, from').fill('6');
  await page.getByLabel('Chest, to').fill('14');
  await page.getByLabel('Chest is important').check();
  await expect(page.getByText(/Every size has the points that decide/)).toBeVisible();
  await page.getByRole('button', { name: 'Save and add pictures' }).click();
  await expect(page).toHaveURL(`/admin/products/${id}`);

  const picture = await sharp({ create: { width: 700, height: 900, channels: 4, background: '#c9a77a' } })
    .png()
    .toBuffer();
  await page.getByLabel('Garment picture for Sand').setInputFiles({ name: 'sand.png', mimeType: 'image/png', buffer: picture });
  await expect(page.getByText('Photo try-on', { exact: true })).toBeVisible();

  await page.getByLabel('Sand, M: 0 now. Add').fill('+5');
  await page.getByRole('button', { name: 'Save the stock' }).click();
  await expect(page.getByLabel('Sand, M: 5 now. Add')).toBeVisible();

  await expect(async () => {
    expect((await page.goto(`/shop/${id}`))?.status()).toBe(200);
    await expect(page.getByText('Only 5 left')).toBeVisible({ timeout: 1_000 });
  }).toPass(WITHIN_A_MINUTE);
  await expect(page.getByText('₦12,500').first()).toBeVisible();
  const buyer = await shopper(page);
  await addFromShop(buyer.page, id, name);
  await buyer.page.context().close();
});

test('a new price is asked for again before anybody pays it, and a placed order keeps its own', async ({ page }) => {
  const { page: buyer } = await shopper(page);
  const { colorways } = (await (await buyer.request.get('/api/v1/products/relay-vest')).json()).data;
  const vest = { product_id: 'relay-vest', colour_id: colorways[0].id, size_id: 'm' };
  const number = await buy(buyer, vest);
  await buyer.goto('/orders');
  await buyer.getByRole('link', { name: new RegExp(number) }).click();
  const paid = await total(buyer, 'Paid').textContent();

  await send(buyer, 'POST', '/cart/items', { ...vest, quantity: 1 });
  await send(buyer, 'PATCH', '/me', { default_address: { ...HOME, phone: '08031234567' } });
  await buyer.goto('/checkout');
  await expect(buyer.getByLabel('Town or city')).toHaveValue('Ikeja');
  const before = naira(await total(buyer, 'You pay').textContent());

  await enter(page);
  await page.goto('/admin/products');
  const price = page.getByLabel('Price of Relay Vest in naira');
  const was = naira(await price.inputValue());
  await price.fill(String(was + 1500));
  await price.press('Enter');
  await expect(page.getByLabel('Price of Relay Vest in naira')).toHaveValue((was + 1500).toLocaleString('en-US'));

  await buyer.getByRole('button', { name: 'Pay with Paystack' }).click();
  await expect(buyer.getByText('The total has changed since you opened this page.')).toBeVisible();
  await expect.poll(async () => naira(await total(buyer, 'You pay').textContent())).toBe(before + 1500);
  await buyer.getByRole('button', { name: 'Pay with Paystack' }).click();
  await expect(buyer.getByRole('link', { name: 'Pretend it was paid' })).toBeVisible();

  await buyer.goto('/orders');
  await buyer.getByRole('link', { name: new RegExp(number) }).click();
  expect(await total(buyer, 'Paid').textContent()).toBe(paid);
  await asOwner('PATCH', '/products/relay-vest', { price: { amount: was, currency: 'NGN', placeholder: false } });
  await buyer.context().close();
});

test('an order moves along, its buyer sees it, and a refund is written down', async ({ page }) => {
  const { page: buyer, email } = await shopper(page);
  const number = await buy(buyer, { product_id: 'market-tote', colour_id: 'natural', size_id: 'one-size' });
  await enter(page);
  await page.goto('/admin/orders');
  await page.getByRole('searchbox', { name: 'Search orders' }).fill(email);
  await expect(page.getByText('1 order', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: number }).click();
  await page.getByLabel('Only the team sees this').fill('Tracking 123');
  await page.getByRole('button', { name: 'Save the note' }).click();
  await expect(page.getByRole('button', { name: 'Save the note' })).toBeDisabled();
  await page.getByRole('button', { name: 'It is on its way' }).click();
  await expect(page.getByRole('button', { name: 'It was delivered' })).toBeVisible();

  await buyer.goto('/orders');
  await buyer.getByRole('link', { name: new RegExp(number) }).click();
  await expect(buyer.getByRole('heading', { name: 'It is on its way' })).toBeVisible();
  await expect(buyer.getByText('Tracking 123')).toHaveCount(0);

  await page.getByRole('button', { name: 'Write down a refund' }).click();
  await page.getByLabel('How much was given back').fill('1,000');
  // The API wants a reason, so the form asks for one before it sends anything.
  await page.getByRole('button', { name: 'Write it down' }).click();
  await expect(page.getByText('Write a few words about why.')).toBeVisible();
  await page.getByLabel('Why, and how it was given back').fill('The strap was torn. Sent back in Paystack.');
  await page.getByRole('button', { name: 'Write it down' }).click();
  await expect(page.getByText('Refund written down')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Refund written down')).toBeVisible();

  await page.goto('/admin/customers');
  await page.getByRole('searchbox', { name: 'Search customers' }).fill(email);
  await expect(page.getByRole('row', { name: new RegExp(email) })).toContainText('1');
  await buyer.context().close();
});

test('a reported design is taken down, and its maker reads why', async ({ page }) => {
  const { page: maker } = await shopper(page, 'Chidi Eze');
  await servePictures(maker);
  const title = `Borrowed logo ${crypto.randomUUID().slice(0, 4)}`;
  const id = await publishTee(maker, title);
  const { page: visitor } = await shopper(page);
  await send(visitor, 'POST', `/lookbook/${id}/report`, { reason: 'copied', note: 'I know this logo.' });

  await enter(page);
  await page.goto('/admin/designs');
  const row = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title }) });
  await expect(row.getByText(/I know this logo/)).toBeVisible();
  await row.getByRole('button', { name: 'Take it down' }).click();
  await page.getByLabel('Why? The designer reads this').fill('It uses the logo of a brand.');
  await page.getByRole('dialog').getByRole('button', { name: 'Take it down' }).click();
  await expect(row).toHaveCount(0);

  await maker.goto('/my-designs');
  await expect(maker.getByText(/It uses the logo of a brand/)).toBeVisible();
  await visitor.goto(`/lookbook/community/${id}`);
  await expect(visitor.getByRole('heading', { name: 'This design is not here' })).toBeVisible();
  await maker.context().close();
  await visitor.context().close();
});

test('the delivery fee counts for the next checkout', async ({ page }) => {
  const { page: buyer } = await shopper(page);
  await addFromShop(buyer, 'market-tote', 'Market Tote');
  await buyer.goto('/cart');
  const fee = naira(await total(buyer, 'Delivery').textContent());
  await enter(page);
  await page.goto('/admin/settings');
  const box = page.getByLabel('Delivery fee, in naira');
  await box.fill('a lot');
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  await expect(page.getByText(/^Write an amount in naira/)).toBeVisible();
  await box.fill(String(fee + 750));
  await page.getByRole('button', { name: 'Save', exact: true }).first().click();
  await expect(page.getByText('Saved. It counts from now on.')).toBeVisible();
  await buyer.reload();
  await expect.poll(async () => naira(await total(buyer, 'Delivery').textContent())).toBe(fee + 750);
  await asOwner('PATCH', '/settings', { delivery_fee: fee });
  await buyer.context().close();
});

test('studio pieces that are missing come back in one go, pictures and all', async ({ page }) => {
  test.slow();
  await asOwner('DELETE', '/products/loft-crew');
  await enter(page);
  await page.goto('/admin/products');
  await expect(page.getByText(/^38 products|^39 products/)).toBeVisible();
  await page.getByRole('button', { name: 'Add the studio pieces' }).click();
  await expect(page.getByRole('progressbar', { name: 'Pieces added' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add the studio pieces' })).toBeEnabled({ timeout: 60_000 });
  await page.getByRole('searchbox', { name: 'Search products' }).fill('loft');
  await expect(page.getByText('1 product', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Loft Crew' })).toBeVisible();
  await expect(page.getByText('Photo try-on ready')).toBeVisible();
  await expect(page.getByPlaceholder('Set a price')).toHaveValue('');
});

test('somebody who helps sees the shop but not the team, and a shopper gets in nowhere', async ({ page }) => {
  await enter(page, HELPER);
  const menu = page.getByRole('navigation').first();
  await expect(menu.getByRole('link', { name: 'Orders' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Team' })).toHaveCount(0);
  await page.goto('/admin/team');
  await expect(page.getByText(/^Only super admins can see and change the team/)).toBeVisible();

  const { page: buyer } = await shopper(page);
  await buyer.goto('/admin');
  await expect(buyer.getByLabel('Work email')).toBeVisible();
  expect((await buyer.request.get('/api/v1/admin/orders')).status()).toBe(401);
  await buyer.context().close();
});

test('every dashboard page is accessible and fits a phone', async ({ page }) => {
  // Eleven pages, each read from top to bottom.
  test.slow();
  const { page: buyer } = await shopper(page);
  await buy(buyer, { product_id: 'market-tote', colour_id: 'natural', size_id: 'one-size' });
  const { orders } = (await (await buyer.request.get('/api/v1/orders')).json()).data;
  const tee = await publishTee(buyer, 'Look at me');
  const { page: visitor } = await shopper(page);
  await send(visitor, 'POST', `/lookbook/${tee}/report`, { reason: 'other', note: 'Hm.' });

  await enter(page);
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of [
    '',
    '/orders',
    `/orders/${orders[0].id}`,
    '/products',
    '/products/anchor-tee',
    '/products/new',
    '/customers',
    '/designs',
    '/try-ons',
    '/team',
    '/settings',
  ]) {
    await page.goto(`/admin${path}`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await expectAccessible(page, path);
  }
  await buyer.context().close();
  await visitor.context().close();
});
