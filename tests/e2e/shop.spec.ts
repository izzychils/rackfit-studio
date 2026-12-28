import { expect, test } from '@playwright/test';
import {
  addFromShop,
  codeFor,
  expectAccessible,
  fillAddress,
  naira,
  newEmail,
  PASSWORD,
  send,
  signedIn,
  signIn,
  total,
} from './helpers.ts';

test('a cart is filled without an account, comes along through sign-in, and is paid after a declined card', async ({
  page,
  browser,
}) => {
  // Somebody with an account, in a browser that does not know them.
  const elsewhere = await browser.newContext();
  const email = await signedIn(await elsewhere.newPage());
  await elsewhere.close();
  await addFromShop(page, 'orbit-low', 'Orbit Low');
  await expect(page).toHaveURL(/\/shop\/orbit-low/);
  await expect(page.getByRole('link', { name: /^Cart/ })).toHaveAccessibleName(/1/);

  await page.goto('/cart');
  await page.getByRole('button', { name: 'One more Orbit Low' }).click();
  await expect(page.getByRole('group', { name: 'How many of Orbit Low' })).toContainText('2');
  const soFar = naira(await total(page, 'So far').textContent());
  await page.getByRole('link', { name: 'Check out' }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await expect(page.getByText('The 2 pieces in your cart come with you.')).toBeVisible();
  await signIn(page, email);
  await expect(page).toHaveURL('/checkout');
  expect(naira(await total(page, 'Pieces').textContent())).toBe(soFar);

  // Nothing is sent before every box makes sense, and the first wrong one is focused.
  const pay = page.getByRole('button', { name: 'Pay with Paystack' });
  await pay.click();
  await expect(page.getByLabel('Phone')).toBeFocused();
  await fillAddress(page);
  const sum = naira(await total(page, 'Pieces').textContent()) + naira(await total(page, 'Delivery').textContent());
  expect(naira(await total(page, 'You pay').textContent())).toBe(sum);
  await page.getByLabel(/^Anything the courier should know/).fill('The gate is green.');

  await pay.click();
  await page.getByRole('link', { name: 'Pretend the card was declined' }).click();
  await expect(page.getByRole('heading', { name: 'The payment did not go through' })).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByRole('link', { name: 'Pretend it was paid' }).click();
  await expect(page.getByRole('heading', { name: 'Thank you, it is paid for' })).toBeVisible();
  await page.getByRole('link', { name: /^Follow order RF-/ }).click();
  expect(naira(await total(page, 'Paid').textContent())).toBe(sum);
  await expect(page.getByText('The gate is green.')).toBeVisible();
  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: 'Your cart is empty' })).toBeVisible();
});

test('an outfit picked by a stranger is in the cart once they have made an account', async ({ page }) => {
  await page.goto('/studio?look=soft-landing&item=halo-bomber&room=avatar&vs=none');
  await page.getByRole('button', { name: 'Add outfit to cart' }).click();
  await expect(page.getByText('Everything is in your cart.')).toBeVisible();
  // A reload loses nothing, and pressing it again never doubles anything.
  await page.reload();
  await page.getByRole('button', { name: 'Add outfit to cart' }).click();
  await expect(page.getByText('Everything is in your cart.')).toBeVisible();
  await page.goto('/cart');
  const lines = page.getByRole('listitem').filter({ has: page.getByRole('group', { name: /^How many/ }) });
  await expect(lines).toHaveCount(4);
  expect(naira(await total(page, 'So far').textContent())).toBe(105_000);
  await expectAccessible(page);

  await page.getByRole('link', { name: 'Check out' }).click();
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page).toHaveURL(/\/sign-up/);
  const email = newEmail();
  await page.getByRole('textbox', { name: 'Name' }).fill('Ada Obi');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/confirm-email/);
  await page.getByLabel('Six-digit code').fill(await codeFor(email));
  await page.getByRole('button', { name: 'Confirm and sign in' }).click();
  await expect(page).toHaveURL('/checkout');
  expect(naira(await total(page, 'Pieces').textContent())).toBe(105_000);

  // It is in the account now, and no longer in this browser.
  const { items } = ((await (await page.request.get('/api/v1/cart')).json()) as { data: { items: unknown[] } }).data;
  expect(items).toHaveLength(4);
  expect(await page.evaluate(() => localStorage.getItem('rackfit.basket'))).toBeNull();
});

test('signing in comes back to the page it was asked for on, also when a link led there', async ({ page }) => {
  await page.goto('/shop?category=shoes');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Your designs' }).click();
  const signIn = page.getByRole('main').getByRole('link', { name: 'Sign in' });
  await expect(signIn).toHaveAttribute('href', '/sign-in?next=%2Fmy-designs');
  await signIn.click();
  await expect(page.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/sign-up?next=%2Fmy-designs');
});

test('what the shop will not take after signing in stays, and says why', async ({ page }) => {
  await signedIn(page);
  await page.addInitScript(() => {
    if (sessionStorage.getItem('filled')) return;
    sessionStorage.setItem('filled', '1');
    const piece = (productId: string, colorId: string, sizeId: string, name: string) => ({
      productId,
      colorId,
      sizeId,
      name,
      quantity: 1,
      refused: null,
    });
    localStorage.setItem(
      'rackfit.basket',
      JSON.stringify([
        piece('summit-puffer', 'ember', 's', 'Summit Puffer'),
        piece('market-tote', 'natural', 'one-size', 'Market Tote'),
      ]),
    );
  });
  await page.goto('/cart');
  await expect(page.getByRole('group', { name: 'How many of Market Tote' })).toBeVisible();
  const left = page.getByRole('region', { name: 'One piece did not make it into your cart' });
  await expect(left).toContainText('Summit Puffer');
  await expect(left).toContainText(/sold out|not for sale/);
  await expectAccessible(page);
  await page.reload();
  await expect(left).toBeVisible();
  await left.getByRole('button', { name: 'Remove Summit Puffer' }).click();
  await expect(left).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'How many of Market Tote' })).toContainText('1');
});

test('an order nobody paid for can be paid later, or cancelled', async ({ page }) => {
  await signedIn(page);
  await addFromShop(page, 'market-tote', 'Market Tote');
  await page.goto('/checkout');
  await fillAddress(page);
  await page.getByRole('button', { name: 'Pay with Paystack' }).click();
  await expect(page.getByRole('link', { name: 'Pretend it was paid' })).toBeVisible();
  // They close the payment page and come back another time.
  await page.goto('/orders');
  await expect(page.getByText('Not paid yet')).toBeVisible();
  await page.getByRole('link', { name: /RF-/ }).click();
  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByRole('link', { name: 'Pretend it was paid' })).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Cancel the order' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByRole('button', { name: 'Pay now' })).toHaveCount(0);
  await page.goto('/orders');
  await expect(page.getByText('Cancelled')).toBeVisible();
});

test('the checkout works with the keyboard alone, and every box is named', async ({ page }) => {
  await signedIn(page);
  await addFromShop(page, 'market-tote', 'Market Tote');
  await page.goto('/checkout');
  await page.getByLabel('Phone').focus();
  for (const text of ['08031234567', '1 Test Close', 'Ikeja']) {
    await page.keyboard.type(text);
    await page.keyboard.press('Tab');
  }
  await expect(page.getByLabel('State', { exact: true })).toBeFocused();
  await page.keyboard.type('Lag');
  await expect(page.getByLabel('State', { exact: true })).toHaveValue('Lagos');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Pay with Paystack' }).press('Enter');
  await expect(page.getByRole('link', { name: 'Pretend it was paid' })).toBeVisible();
});

test('a dropped connection keeps what was typed, and never orders twice', async ({ page }) => {
  await signedIn(page);
  await addFromShop(page, 'market-tote', 'Market Tote');
  await page.goto('/checkout');
  await fillAddress(page);
  // The order arrives, but its answer is lost on the way back.
  await page.route('**/api/v1/orders', async (route) => {
    await route.fetch();
    await route.abort();
  });
  const pay = page.getByRole('button', { name: 'Pay with Paystack' });
  await pay.click();
  await expect(page.getByRole('alert').filter({ hasText: /connection/i })).toBeVisible();
  await expect(page.getByLabel('Town or city')).toHaveValue('Ikeja');
  await page.unroute('**/api/v1/orders');
  await pay.click();
  await page.getByRole('link', { name: 'Pretend it was paid' }).click();
  await page.goto('/orders');
  await expect(page.getByRole('link', { name: /RF-/ })).toHaveCount(1);
});

test('a size that is sold out can be tried on, but not bought', async ({ page }) => {
  await signedIn(page);
  await page.goto('/shop/summit-puffer');
  await expect(page.getByRole('radio', { name: 'S', exact: true })).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'M', exact: true })).toBeChecked();
  await expect(page.getByText('Only 3 left')).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText('Summit Puffer is in your cart.')).toBeVisible();

  await page.goto('/studio?item=summit-puffer&size=s&room=avatar&vs=none');
  await expect(page.getByRole('radio', { name: /^S\b/ }).first()).toBeChecked();
  await expect(page.getByText('3 pieces, 1 sold out')).toBeVisible();
  // It asks before it leaves something out.
  await page.getByRole('button', { name: 'Add outfit to cart' }).click();
  await expect(page.getByRole('dialog')).toContainText('Summit Puffer in S is sold out.');
  await page.getByRole('button', { name: 'Add 3 pieces' }).click();
  await expect(page.getByText('Everything is in your cart.')).toBeVisible();
});

test('an account is made with a code from an email, and moves saved pieces along', async ({ page }) => {
  await page.goto('/shop/atlas-varsity');
  await page.getByRole('button', { name: 'Save Atlas Varsity' }).click();
  const email = newEmail();
  await page.goto('/sign-up');
  await page.getByRole('textbox', { name: 'Name' }).fill('Ada Obi');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/confirm-email/);

  const right = await codeFor(email);
  const code = page.getByLabel('Six-digit code');
  const confirm = page.getByRole('button', { name: 'Confirm and sign in' });
  await code.fill(right === '000000' ? '111111' : '000000');
  await confirm.click();
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await code.fill(right);
  await confirm.click();
  await expect(page).not.toHaveURL(/confirm-email/);
  // Nothing about the account is left lying around in the browser.
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain(PASSWORD);

  await page.goto('/saved');
  await expect(page.getByRole('link', { name: 'Atlas Varsity' })).toBeVisible();
  await expect(page.getByText('in your account')).toBeVisible();
  await page.goto('/account');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/');
  await page.goto('/saved');
  await expect(page.getByRole('heading', { name: 'Nothing saved yet' })).toBeVisible();
});

test('a password never ends up in the address, however early somebody presses', async ({ page }) => {
  // The scripts never arrive, as on a very slow line.
  await page.route(/\/_next\/static\/.*\.js/, () => undefined);
  for (const [path, action] of [
    ['/sign-in', 'Sign in'],
    ['/sign-up', 'Create account'],
  ] as const) {
    await page.goto(path, { waitUntil: 'commit' });
    await page.getByLabel('Password').fill('made-up-password');
    await expect(page.getByRole('main').getByRole('button', { name: action })).toBeDisabled();
    await page.getByLabel('Password').press('Enter');
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(path);
  }
});

test('a forgotten password is replaced with a code', async ({ page }) => {
  const email = await signedIn(page);
  await page.context().clearCookies();
  await page.goto('/sign-in');
  await signIn(page, email, 'not the password');
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await page.getByRole('link', { name: 'Forgotten your password?' }).click();
  // Both pages have a box for an email.
  await expect(page.getByRole('heading', { name: 'Forgotten it?' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('button', { name: 'Send me a code' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  await page.getByLabel('Six-digit code').fill(await codeFor(email));
  await page.getByRole('button', { name: 'Check the code' }).click();
  await page.getByLabel('New password').fill('another-made-up-one');
  await page.getByRole('button', { name: 'Save the new password' }).click();
  await expect(page.getByRole('heading', { name: 'That is changed' })).toBeVisible();
  await page.goto('/sign-in');
  await signIn(page, email, 'another-made-up-one');
  await expect(page).not.toHaveURL(/sign-in/);
});

test('an account fills in the checkout, and nobody else sees its orders', async ({ page, browser }) => {
  await signedIn(page);
  await page.goto('/account');
  const parcels = page.getByRole('region', { name: 'Where parcels go' });
  await parcels.getByLabel('Phone').fill('0803 123 4567');
  await parcels.getByLabel('Street address').fill('1 Test Close');
  await parcels.getByLabel('Town or city').fill('Ikeja');
  await parcels.getByLabel('State').selectOption('Lagos');
  await parcels.getByRole('button', { name: 'Save' }).click();
  await expect(parcels.getByText(/^Saved/)).toBeVisible();

  await addFromShop(page, 'signal-cap', 'Signal Cap');
  await page.goto('/checkout');
  await expect(page.getByLabel('Town or city')).toHaveValue('Ikeja');
  await page.getByRole('button', { name: 'Pay with Paystack' }).click();
  await page.getByRole('link', { name: 'Pretend it was paid' }).click();
  const follow = page.getByRole('link', { name: /^Follow order RF-/ });
  const address = await follow.getAttribute('href');

  const context = await browser.newContext();
  const stranger = await context.newPage();
  await stranger.goto(address!);
  await expect(stranger.getByRole('heading', { name: 'Sign in to see this order' })).toBeVisible();
  await signedIn(stranger, 'Somebody Else');
  await stranger.reload();
  await expect(stranger.getByText('1 Test Close')).toHaveCount(0);
  await expect(stranger.getByRole('heading', { name: /not|cannot/i })).toBeVisible();
  await context.close();
});

test('a session that ran out is renewed without anybody noticing', async ({ page }) => {
  await signedIn(page);
  await send(page, 'POST', '/cart/items', { product_id: 'market-tote', colour_id: 'natural', size_id: 'one-size', quantity: 1 });
  await page.context().clearCookies({ name: 'rackfit_access' });
  await page.goto('/cart');
  await expect(page.getByRole('link', { name: 'Market Tote' })).toBeVisible();
  // Once both are gone it says so, and does not pretend the cart is empty.
  await page.context().clearCookies();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in to see your cart' })).toBeVisible();
});
