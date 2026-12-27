import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test.skip(({ viewport }) => viewport?.width !== 1280, 'the API is the same on every screen');

const origin = { origin: 'http://localhost:3210' };
const fields = { variant_id: 'halo-bomber.lilac', adult: 'true', photo_rights: 'true', consent_version: '2026-12-15' };
const photo = async () => ({
  name: 'a.jpg',
  mimeType: 'image/jpeg',
  buffer: await sharp({ create: { width: 500, height: 700, channels: 3, background: '#777' } })
    .jpeg()
    .toBuffer(),
});
const key = () => crypto.randomUUID();

test('another site cannot start a try-on', async ({ request }) => {
  for (const headers of [{}, { origin: 'https://evil.example' }] as Record<string, string>[]) {
    const response = await request.post('/api/v1/try-ons', {
      headers,
      multipart: { ...fields, idempotency_key: key(), photo: await photo() },
    });
    expect(response.status()).toBe(403);
  }
});

test('consent is checked on the server', async ({ request }) => {
  const { adult: _adult, ...without } = fields;
  const response = await request.post('/api/v1/try-ons', {
    headers: origin,
    multipart: { ...without, idempotency_key: key(), photo: await photo() },
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toMatchObject({
    status: 'failure',
    status_code: 403,
    data: { code: 'CONSENT_REQUIRED', retryable: false },
  });
});

test('a disguised file is refused', async ({ request }) => {
  const response = await request.post('/api/v1/try-ons', {
    headers: origin,
    multipart: {
      ...fields,
      idempotency_key: key(),
      photo: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<script>') },
    },
  });
  expect(response.status()).toBe(415);
});

test('jobs belong to one session, and the cookie is locked down', async ({ request, playwright }) => {
  const idempotency_key = key();
  const send = async () =>
    request.post('/api/v1/try-ons', { headers: origin, multipart: { ...fields, idempotency_key, photo: await photo() } });
  const first = await send();
  expect(first.status()).toBe(202);
  const { id } = (await first.json()).data;
  expect((await (await send()).json()).data.id).toBe(id);

  const cookie = first.headers()['set-cookie'] ?? '';
  for (const flag of ['__Host-', 'HttpOnly', 'Secure', 'SameSite=strict'])
    expect(cookie.toLowerCase()).toContain(flag.toLowerCase());

  const stranger = await playwright.request.newContext({ baseURL: 'http://localhost:3210' });
  expect((await stranger.get(`/api/v1/try-ons/${id}`)).status()).toBe(401);
  await stranger.dispose();
});

test('the try-on dashboard says what is missing when no API is connected', async ({ page }) => {
  await page.goto('/admin/service');
  await expect(page.getByRole('heading', { name: 'Not connected yet' })).toBeVisible();
});
