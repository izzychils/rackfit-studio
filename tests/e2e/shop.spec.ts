import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { addFromShop, fillDetails, naira, PASSWORD, signUp, total } from './helpers.ts';

test('a cart becomes a paid order, also after a declined card', async ({ page }) => {
  await addFromShop(page, 'orbit-low', 'Orbit Low');
  await page.goto('/cart');
  await page.getByRole('button', { name: 'One more Orbit Low' }).click();
  await expect(page.getByRole('group', { name: 'How many of Orbit Low' })).toContainText('2');
  await page.getByRole('link', { name: 'Check out' }).click();

  // Nothing is sent before every box makes sense, and the first wrong one is focused.
  await page.getByRole('button', { name: 'Go to practice payment' }).click();
  await expect(page.getByLabel('Full name')).toBeFocused();
  await fillDetails(page);
  const [pieces, delivery, pay] = [total(page, 'Pieces'), total(page, 'Delivery'), total(page, 'You pay')];
  const sum = naira(await pieces.textContent()) + naira(await delivery.textContent());
  await expect.poll(async () => naira(await pay.textContent())).toBe(sum);

  await page.getByRole('button', { name: 'Go to practice payment' }).click();
  await expect(page.getByText('Practice payment. No money moves.')).toBeVisible();
  await page.getByRole('button', { name: 'Pretend the card was declined' }).click();
  await expect(page.getByRole('heading', { name: 'The payment did not go through' })).toBeVisible();
  // The pieces are still in the cart.
  await expect(page.getByRole('link', { name: /^Cart/ })).toHaveAccessibleName(/2/);

  await page.getByRole('button', { name: 'Try paying again' }).click();
  await page.getByRole('button', { name: 'Pretend it was paid' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you, it is paid for' })).toBeVisible();
  expect(naira(await total(page, 'Paid').textContent())).toBe(sum);
  await expect(page.getByText(/^Practice order\. No money moved/)).toBeVisible();
  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
});

test('the checkout works with the keyboard alone, and every box is named', async ({ page }) => {
  await addFromShop(page, 'market-tote', 'Market Tote');
  await page.goto('/checkout');
  await page.getByLabel('Full name').focus();
  for (const text of ['Ada Obi', 'ada@example.com', '08031234567', '1 Test Close', 'Ikeja']) {
    await page.keyboard.type(text);
    await page.keyboard.press('Tab');
  }
  await expect(page.getByLabel('State', { exact: true })).toBeFocused();
  await page.keyboard.type('Lag');
  await expect(page.getByLabel('State', { exact: true })).toHaveValue('Lagos');
  await expect(page.getByText('How should it get to you?')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Go to practice payment' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Pretend it was paid' })).toBeVisible();
});

test('a quote that cannot be reached keeps what was typed', async ({ page }) => {
  await addFromShop(page, 'market-tote', 'Market Tote');
  await page.goto('/checkout');
  await page.route('**/api/shop/checkout/quote', (route) => route.abort());
  await page.getByLabel('Full name').fill('Ada Obi');
  await page.getByLabel('State', { exact: true }).selectOption('Kano');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await page.unroute('**/api/shop/checkout/quote');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('How should it get to you?')).toBeVisible();
  await expect(page.getByLabel('Full name')).toHaveValue('Ada Obi');
});

test('an account keeps the cart, the profile and the orders, and nobody else sees them', async ({ page, browser }) => {
  await addFromShop(page, 'signal-cap', 'Signal Cap');
  const email = await signUp(page);
  await expect(page.getByRole('heading', { name: 'Ada Obi' })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Cart/ })).toHaveAccessibleName(/1/);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain(PASSWORD);

  await page.getByLabel('Phone').fill('0803 123 4567');
  await page.getByLabel('Street address').fill('1 Test Close');
  await page.getByLabel('Town or city').fill('Ikeja');
  await page.getByLabel('State').selectOption('Lagos');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  // The profile fills in the checkout.
  await page.goto('/checkout');
  await expect(page.getByLabel('Email')).toHaveValue(email);
  await expect(page.getByLabel('Town or city')).toHaveValue('Ikeja');
  await page.getByRole('button', { name: 'Go to practice payment' }).click();
  await page.getByRole('button', { name: 'Pretend it was paid' }).click();
  const number = await page.getByText(/^Order RF-/).textContent();
  await page.goto('/account');
  await expect(page.getByRole('link', { name: new RegExp(number!.replace('Order ', '')) })).toBeVisible();

  const stranger = await browser.newPage();
  await stranger.goto('/account');
  await expect(stranger.getByRole('heading', { name: 'You are not signed in' })).toBeVisible();
  expect((await stranger.request.get('/api/shop/orders')).status()).toBe(401);
  await stranger.goto('/sign-in');
  await stranger.getByRole('textbox', { name: 'Email' }).fill(email);
  await stranger.getByLabel('Password').fill('something else');
  await stranger.getByRole('button', { name: 'Sign in' }).click();
  await expect(stranger.getByRole('alert')).toBeVisible();
  await stranger.close();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: /^Cart/ })).not.toHaveAccessibleName(/1/);

  // Leaving for good takes the password, and the way back in is gone. The order can still be opened.
  const signIn = async () => {
    await page.goto('/sign-in');
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
  };
  await signIn();
  await expect(page).not.toHaveURL(/sign-in/);
  await page.goto('/account');
  const order = await page.getByRole('link', { name: new RegExp(number!.replace('Order ', '')) }).getAttribute('href');
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByLabel('Your password').fill('something else');
  await page.getByRole('button', { name: 'Delete it for good' }).click();
  await expect(page.getByText('That is not your password.')).toBeVisible();
  await page.getByLabel('Your password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Delete it for good' }).click();
  await expect(page).toHaveURL('/');
  await signIn();
  await expect(page.getByText('That email and password do not match.')).toBeVisible();
  await page.goto(order!);
  await expect(page.getByRole('heading', { name: 'Thank you, it is paid for' })).toBeVisible();
});

test('another site cannot order for somebody', async ({ request }) => {
  const line = { lines: [{ variantId: 'anchor-tee.chalk.m', quantity: 1, designId: '' }], how: 'add', key: crypto.randomUUID() };
  for (const headers of [{ origin: 'https://evil.example' }, {}] as Record<string, string>[])
    expect((await request.post('/api/shop/cart/lines', { headers, data: line })).status()).toBe(403);
  expect((await request.post('/api/shop/webhooks/paystack', { data: { event: 'charge.success' } })).status()).toBe(401);
});
