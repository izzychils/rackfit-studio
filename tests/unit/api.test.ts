import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiOrigin } from '@/config/api-origin';
import { toWire, tryOnWireSchema } from '@/domain/try-on/wire';
import type { ApiFailure } from '@/lib/api';
import { callApi, NO_ANSWER } from '@/lib/api';

const answer = (body: unknown, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })),
  );
const call = () => callApi('/api/v1/x', {}, z.object({ n: z.number() }));
const failure = () =>
  call().then(
    () => Promise.reject(new Error('it did not fail')),
    (e: unknown) => e as ApiFailure,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('one API call', () => {
  it('returns the data out of its envelope', async () => {
    answer({ status: 'success', status_code: 200, message: 'ok', data: { n: 3 } });
    expect(await call()).toEqual({ n: 3 });
  });

  it('carries what the API says about a failure', async () => {
    const data = { code: 'RATE_LIMITED', retryable: true, retry_after_seconds: 12 };
    answer({ status: 'failure', status_code: 429, message: 'Slow down.', data }, 429);
    expect(await failure()).toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfterSeconds: 12, message: 'Slow down.' });
  });

  it('keeps the message for each field of a form', async () => {
    const errors = [{ field: 'price', message: 'Must be positive.' }];
    answer({ status: 'failure', status_code: 422, message: 'Check the form.', data: { errors } }, 422);
    expect((await failure()).fields).toEqual(errors);
  });

  it('explains a gateway page, a wrong shape and no answer in plain words', async () => {
    answer('<html>502 Bad Gateway</html>', 502);
    expect(await failure()).toMatchObject({
      status: 502,
      retryable: true,
      message: expect.stringMatching(/on our side/) as string,
    });
    answer({ status: 'success', status_code: 200, message: 'ok', data: { n: 'three' } });
    expect(await failure()).toMatchObject({ retryable: true });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    expect(await failure()).toMatchObject({ status: 0, message: NO_ANSWER });
  });
});

describe('a request that never reached the API', () => {
  const lostOnce = () => {
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('Internal Server Error', { status: 500 }))
      .mockResolvedValue(Response.json({ status: 'success', status_code: 200, message: 'ok', data: { n: 7 } }));
    vi.stubGlobal('fetch', send);
    return send;
  };
  const shape = z.object({ n: z.number() });

  it('is sent once more when that is safe', async () => {
    const send = lostOnce();
    expect(await call()).toEqual({ n: 7 });
    expect(send).toHaveBeenCalledTimes(2);
    lostOnce();
    expect(await callApi('/api/v1/x', { method: 'POST' }, shape, { repeatable: true })).toEqual({ n: 7 });
  });

  it('is not repeated when it could create something twice', async () => {
    const send = lostOnce();
    await expect(callApi('/api/v1/x', { method: 'POST' }, shape)).rejects.toMatchObject({ status: 500 });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('is not repeated when the API itself said no', async () => {
    answer({ status: 'failure', status_code: 500, message: 'Broken.', data: null }, 500);
    expect(await failure()).toMatchObject({ message: 'Broken.' });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('try-ons on the wire', () => {
  const view = {
    id: 'a1',
    status: 'ready' as const,
    variantId: 'halo-bomber.ink',
    imageUrl: '/api/v1/try-ons/a1/image',
    simulated: false,
    failure: null,
    createdAt: '2026-12-15T10:00:00Z',
    expiresAt: '2026-12-16T09:00:00Z',
  };

  it('survives the trip', () => {
    expect(toWire(view)).toHaveProperty('variant_id', 'halo-bomber.ink');
    expect(tryOnWireSchema.parse(toWire(view))).toEqual(view);
  });

  it('refuses a picture on another site', () => {
    expect(tryOnWireSchema.safeParse({ ...toWire(view), image_url: 'https://elsewhere.test/a.jpg' }).success).toBe(false);
  });
});

describe('where the API is', () => {
  it('is nowhere by default, and must be a full address', () => {
    expect(apiOrigin({})).toBeNull();
    expect(apiOrigin({ RACKFIT_API_ORIGIN: ' ' })).toBeNull();
    expect(apiOrigin({ RACKFIT_API_ORIGIN: 'https://api.example.com/api/v1/' })).toBe('https://api.example.com');
    expect(() => apiOrigin({ RACKFIT_API_ORIGIN: 'api.example.com' })).toThrow(/full address/);
  });

  it('gets every /api/v1 request before the routes in this app do', async () => {
    const rewrites = async () => (await (await import('../../next.config')).default.rewrites!()) as { beforeFiles: unknown[] };
    expect((await rewrites()).beforeFiles).toEqual([]);
    vi.resetModules();
    vi.stubEnv('RACKFIT_API_ORIGIN', 'https://api.example.com');
    expect((await rewrites()).beforeFiles).toEqual([
      { source: '/api/v1/:path*', destination: 'https://api.example.com/api/v1/:path*' },
    ]);
  });
});
