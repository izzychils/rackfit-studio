import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, type Route } from '@playwright/test';
import sharp from 'sharp';
import { OWNER } from '../stand-in/state.ts';

/** The stand-in API. Tests only talk to it directly for what a person would do elsewhere: read an email, run the shop. */
const API = 'http://127.0.0.1:8766';
const SITE = { origin: 'http://localhost:3210' };

export const portrait = () =>
  sharp({ create: { width: 900, height: 1200, channels: 3, background: '#b9a08a' } })
    .jpeg()
    .toBuffer();

/** Every test gets people of its own, so tests beside each other never meet. */
export const newEmail = () => `shopper-${crypto.randomUUID().slice(0, 8)}@example.com`;
export const PASSWORD = 'made-up-for-tests';

/** The six digits that would have been emailed. */
export async function codeFor(email: string): Promise<string> {
  const code = (await (await fetch(`${API}/stand-in/code?email=${encodeURIComponent(email)}`)).json()) as string | null;
  expect(code, `a code for ${email}`).toMatch(/^\d{6}$/);
  return code!;
}

/** Sends something to the shop as whoever this browser is signed in as. */
export async function send(page: Page, method: 'POST' | 'PUT' | 'PATCH', path: string, data: object): Promise<unknown> {
  const response = await page.request.fetch(`/api/v1${path}`, { method, headers: SITE, data });
  const reply = (await response.json()) as { message: string; data: unknown };
  expect(response.ok(), `${path}: ${reply.message}`).toBe(true);
  return reply.data;
}

/** An account that is signed in on this page, without filling in the forms again for every test. */
export async function signedIn(page: Page, name = 'Ada Obi'): Promise<string> {
  const email = newEmail();
  await send(page, 'POST', '/auth/register', { name, email, password: PASSWORD });
  await send(page, 'POST', '/auth/verify-email', { email, otp: await codeFor(email) });
  // How the site knows that it is worth asking who this is.
  await page.context().addInitScript(() => localStorage.setItem('rackfit.visit', '"a-test"'));
  return email;
}

export async function signIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

let token: string | null = null;
/** Changes something the way somebody at the shop would. */
export async function asOwner(method: string, path: string, body?: object): Promise<unknown> {
  const call = async (where: string, how: RequestInit) => {
    const response = await fetch(`${API}/api/v1/admin${where}`, how);
    const reply = (await response.json()) as { message: string; data: unknown };
    expect(response.ok, `${where}: ${reply.message}`).toBe(true);
    return reply.data;
  };
  const json = { 'content-type': 'application/json' };
  token ??= (
    (await call('/auth/login', { method: 'POST', headers: json, body: JSON.stringify(OWNER) })) as { access_token: string }
  ).access_token;
  return call(path, {
    method,
    headers: { ...json, authorization: `Bearer ${token}` },
    ...(body && { body: JSON.stringify(body) }),
  });
}

/**
 * The stand-in only pretends to keep pictures on Cloudinary. This hands over the
 * garments that are in the repository, and the designs it was sent.
 */
export async function servePictures(page: Page): Promise<void> {
  const hand = async (route: Route, address: string) => {
    const name = basename(new URL(address).pathname);
    const body = address.includes('/designs/')
      ? await fetch(`${API}/stand-in/files/${name}`).then(async (r) => (r.ok ? Buffer.from(await r.arrayBuffer()) : null))
      : await readFile(join('public/assets/garments', name)).catch(() => null);
    if (!body) return route.abort();
    return route.fulfill({ body, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } });
  };
  await page.route('https://res.cloudinary.com/**', (route) => hand(route, route.request().url()));
  await page.route(/_next\/image\?url=https%3A%2F%2Fres\.cloudinary\.com/, (route) =>
    hand(route, new URL(route.request().url()).searchParams.get('url')!),
  );
}

/** A browser that cannot do 3D, like an old phone. */
export const without3d = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith('webgl') ? null : real.call(this, kind, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });

/** What is on a canvas right now: how much of it is filled, and something that changes whenever the picture does. */
export const drawnOn = (canvas: Locator): Promise<{ filled: number; mark: string }> =>
  canvas.evaluate((element: HTMLCanvasElement) => {
    const small = document.createElement('canvas');
    small.width = 60;
    small.height = 60;
    const context = small.getContext('2d')!;
    if (element.width > 0 && element.height > 0) context.drawImage(element, 0, 0, 60, 60);
    const { data } = context.getImageData(0, 0, 60, 60);
    let filled = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 100) filled++;
    return { filled: filled / 3600, mark: small.toDataURL() };
  });

export async function addFromShop(page: Page, id: string, name: string): Promise<void> {
  await page.goto(`/shop/${id}`);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByText(`${name} is in your cart.`)).toBeVisible();
}

export const HOME = { name: 'Ada Obi', phone: '0803 123 4567', street: '1 Test Close', city: 'Ikeja', state: 'Lagos' };

export async function fillAddress(page: Page): Promise<void> {
  await page.getByLabel('Who is it for?').fill(HOME.name);
  await page.getByLabel('Phone').last().fill(HOME.phone);
  await page.getByLabel('Street address').fill(HOME.street);
  await page.getByLabel('Town or city').fill(HOME.city);
  await page.getByLabel('State', { exact: true }).selectOption(HOME.state);
}

/** From an empty cart to a paid order, quickly. Gives back its number. */
export async function buy(page: Page, product: { product_id: string; colour_id: string; size_id: string }): Promise<string> {
  const cart = (await send(page, 'POST', '/cart/items', { ...product, quantity: 1 })) as { total: number };
  const { order, payment } = (await send(page, 'POST', '/orders', {
    address: HOME,
    expected_total: cart.total,
    idempotency_key: crypto.randomUUID(),
  })) as { order: { order_number: string }; payment: { authorization_url: string } };
  await fetch(`${payment.authorization_url}/success`, { redirect: 'manual' });
  return order.order_number;
}

/** A tee in the lookbook, as the designer page would have sent it. */
export async function publishTee(page: Page, title: string): Promise<string> {
  const picture = (background: string) =>
    sharp({ create: { width: 400, height: 480, channels: 4, background } })
      .png()
      .toBuffer();
  const file = async (background: string) => ({ name: 'a.png', mimeType: 'image/png', buffer: await picture(background) });
  const response = await page.request.post('/api/v1/designs', {
    headers: SITE,
    multipart: {
      title,
      colour_id: 'chalk',
      publish: 'true',
      artwork: {
        name: 'artwork.json',
        mimeType: 'application/json',
        buffer: Buffer.from('{"front":{"objects":[]},"back":null}'),
      },
      front: await file('#6747e0'),
      preview: await file('#e0dcee'),
    },
  });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { data: { id: string } }).data.id;
}

/** One row of the totals, like "Delivery". */
export const total = (page: Page, name: string | RegExp) =>
  page.getByRole('term').filter({ hasText: name }).locator('xpath=following-sibling::dd[1]');

export const naira = (text: string | null) => Number((text ?? '').replace(/[^\d.]/g, ''));

/** Readable by everybody, and no wider than the screen. */
export async function expectAccessible(page: Page, where = page.url()): Promise<void> {
  await page.waitForLoadState('networkidle');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${where} ${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);
}
