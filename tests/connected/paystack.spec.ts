import { expect, test, type Page } from '@playwright/test';
import { addFromShop, fillDetails, naira, total } from '../e2e/helpers.ts';
import { addStudioPieces, reset, servePictures } from './stand-in.ts';

/** Up to Paystack's own page, or the page that stands in for it here. */
async function toPaymentPage(page: Page): Promise<number> {
  await addFromShop(page, 'market-tote', 'Market Tote');
  await page.goto('/checkout');
  await fillDetails(page);
  const amount = naira(await total(page, 'You pay').textContent());
  await page.getByRole('button', { name: 'Pay with Paystack' }).click();
  await expect(page.getByRole('heading', { name: `NGN ${amount}` })).toBeVisible();
  return amount;
}

test.beforeEach(async ({ page }) => {
  await reset();
  await servePictures(page);
  await addStudioPieces(page);
});

test('a payment that Paystack confirms makes one paid order, however often it says so', async ({ page }) => {
  const amount = await toPaymentPage(page);
  await page.getByRole('link', { name: 'Pay', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thank you, it is paid for' })).toBeVisible();
  expect(naira(await total(page, 'Paid').textContent())).toBe(amount);
  await expect(page.getByText('Practice order')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Progress' }).getByText(/[Pp]ayment .*(confirmed|received)/)).toHaveCount(1);
});

test('a closed payment page and a declined card can both be tried again', async ({ page }) => {
  await toPaymentPage(page);
  await page.getByRole('link', { name: 'Close the page' }).click();
  await expect(page.getByRole('heading', { name: 'The payment did not go through' })).toBeVisible();
  const first = page.url();
  await page.getByRole('button', { name: 'Try paying again' }).click();
  await page.getByRole('link', { name: 'Decline the card' }).click();
  await page.getByRole('button', { name: 'Try paying again' }).click();
  await page.getByRole('link', { name: 'Pay', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thank you, it is paid for' })).toBeVisible();
  expect(page.url()).toBe(first);
});

test('a payment for another amount is never taken as paid', async ({ page }) => {
  await toPaymentPage(page);
  await page.getByRole('link', { name: 'Pay less than asked' }).click();
  await expect(page.getByRole('heading', { name: 'We are checking your payment' })).toBeVisible();
});
