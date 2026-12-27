import { expect, type Page } from '@playwright/test';
import sharp from 'sharp';

export const portrait = () =>
  sharp({ create: { width: 900, height: 1200, channels: 3, background: '#b9a08a' } })
    .jpeg()
    .toBuffer();

/** Every run gets people of its own, so runs beside each other never meet. */
export const newEmail = () => `shopper-${crypto.randomUUID().slice(0, 8)}@example.com`;
export const PASSWORD = 'made-up-for-tests';

export async function signUp(page: Page, name = 'Ada Obi', next = ''): Promise<string> {
  const email = newEmail();
  await page.goto(`/sign-up${next && `?next=${next}`}`);
  await page.getByRole('textbox', { name: 'Name' }).fill(name);
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  return email;
}

export async function addFromShop(page: Page, id: string, name: string): Promise<void> {
  await page.goto(`/shop/${id}`);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText(`${name} is in your cart.`)).toBeVisible();
}

export async function fillDetails(page: Page, state = 'Lagos'): Promise<void> {
  await page.getByLabel('Full name').fill('Ada Obi');
  await page.getByLabel('Email').fill('ada@example.com');
  await page.getByLabel('Phone').fill('0803 123 4567');
  await page.getByLabel('Street address').fill('1 Test Close');
  await page.getByLabel('Town or city').fill('Ikeja');
  await page.getByLabel('State', { exact: true }).selectOption(state);
  await expect(page.getByText('How should it get to you?')).toBeVisible();
}

/** One row of the totals, like "Delivery". */
export const total = (page: Page, name: string | RegExp) =>
  page.getByRole('term').filter({ hasText: name }).locator('xpath=following-sibling::dd[1]');

export const naira = (text: string | null) => Number((text ?? '').replace(/[^\d.]/g, ''));
