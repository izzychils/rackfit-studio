import { describe, expect, it, vi } from 'vitest';
import { ClothsyProvider } from '@/server/providers/clothsy';

const BASE = 'https://api.clothsyai.fabricvton.com/api/v1';
const json = (status: number, body: unknown, headers: Record<string, string> = {}) => Response.json(body, { status, headers });

function provider(...responses: (Response | Error)[]) {
  const send = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const next = responses.shift();
    if (!next) throw new Error('unexpected request');
    if (next instanceof Error) throw next;
    return next;
  });
  const sleep = vi.fn(async (_ms: number) => {});
  return {
    send,
    sleep,
    clothsy: new ClothsyProvider({ apiKey: 'clothsy_live_test', baseUrl: BASE, fetch: send as unknown as typeof fetch, sleep }),
  };
}
const start = { personImageId: 'img_p', garmentImageId: 'img_g', title: 'Halo Bomber, Lilac', idempotencyKey: 'k'.repeat(16) };
const code = (c: string) => expect.objectContaining({ code: c });

describe('ClothsyProvider', () => {
  it('uploads a file field and leaves the boundary to fetch', async () => {
    const { clothsy, send } = provider(json(201, { id: 'img_1', expiresAt: '2026-12-16T00:00:00Z' }));
    expect(await clothsy.uploadImage(Buffer.from('x'), 'image/jpeg')).toBe('img_1');
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe(`${BASE}/images`);
    expect((init!.body as FormData).get('file')).toBeInstanceOf(Blob);
    expect(new Headers(init!.headers).has('content-type')).toBe(false);
    expect(new Headers(init!.headers).get('authorization')).toBe('Bearer clothsy_live_test');
  });

  it('sends the documented body and key', async () => {
    const { clothsy, send } = provider(json(202, { id: 'job', status: 'pending', pollUrl: '/x' }));
    expect(await clothsy.start(start)).toMatchObject({ id: 'job' });
    const init = send.mock.calls[0]![1]!;
    expect(new Headers(init.headers).get('idempotency-key')).toBe(start.idempotencyKey);
    expect(JSON.parse(init.body as string)).toEqual({
      personImageId: 'img_p',
      garmentImageId: 'img_g',
      title: start.title,
      consent: true,
    });
  });

  it('retries a server error with the same key', async () => {
    const { clothsy, send, sleep } = provider(
      json(503, { error: 'x', code: 'UNAVAILABLE' }),
      new TypeError('network'),
      json(202, { id: 'job' }),
    );
    await clothsy.start(start);
    const keys = send.mock.calls.map(([, init]) => new Headers(init!.headers).get('idempotency-key'));
    expect(new Set(keys).size).toBe(1);
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual([1000, 2000]);
  });

  it('waits as long as it is told, if that is short', async () => {
    const { clothsy, sleep } = provider(json(429, { code: 'RATE_LIMITED' }, { 'retry-after': '3' }), json(202, { id: 'job' }));
    await clothsy.start(start);
    expect(sleep).toHaveBeenCalledWith(3000);
  });

  it('hands a long wait back to the shopper', async () => {
    const { clothsy, send } = provider(json(429, { code: 'RATE_LIMITED' }, { 'retry-after': '40' }));
    await expect(clothsy.start(start)).rejects.toMatchObject({ code: 'RATE_LIMITED', retryAfterSeconds: 40 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([
    [422, 'PERSON_PHOTO_REJECTED', 'PHOTO_REJECTED'],
    [422, 'GARMENT_REJECTED', 'GARMENT_REJECTED'],
    [403, 'CONSENT_REQUIRED', 'CONSENT_REQUIRED'],
    [402, 'INSUFFICIENT_CREDITS', 'PROVIDER_OUT_OF_CREDITS'],
    [401, 'INVALID_API_KEY', 'PROVIDER_NOT_CONFIGURED'],
    [400, 'SOMETHING_NEW', 'PROVIDER_UNAVAILABLE'],
  ])('maps %i %s without retrying', async (status, theirs, ours) => {
    const { clothsy, send } = provider(json(status, { error: 'x', code: theirs }));
    await expect(clothsy.start(start)).rejects.toEqual(code(ours));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('reads a failed job out of a 200 response', async () => {
    const { clothsy } = provider(json(200, { id: 'job', status: 'failed', resultUrl: null, message: 'no person' }));
    expect(await clothsy.check('job')).toEqual({ status: 'failed', message: 'no person' });
  });

  it.each([
    'http://169.254.169.254/latest',
    'https://evil.example/i/x',
    'https://api.clothsyai.fabricvton.com.evil.example/x',
    'file:///etc/passwd',
  ])('will not fetch a result from %s', async (resultUrl) => {
    const { clothsy, send } = provider(json(200, { status: 'success', resultUrl }));
    await expect(clothsy.check('job')).rejects.toEqual(code('PROVIDER_UNAVAILABLE'));
    await expect(clothsy.openResult(resultUrl)).rejects.toEqual(code('PROVIDER_UNAVAILABLE'));
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does not send the key when fetching a finished image', async () => {
    const { clothsy, send } = provider(new Response('img', { headers: { 'content-type': 'image/png' } }));
    const { contentType } = await clothsy.openResult('https://api.clothsyai.fabricvton.com/i/abc');
    expect(contentType).toBe('image/png');
    expect(send.mock.calls[0]![1]!.headers).toBeUndefined();
  });

  it('refuses a result that is not an image', async () => {
    const { clothsy } = provider(new Response('<html>', { headers: { 'content-type': 'text/html' } }));
    await expect(clothsy.openResult('https://api.clothsyai.fabricvton.com/i/abc')).rejects.toEqual(code('PROVIDER_UNAVAILABLE'));
  });
});
