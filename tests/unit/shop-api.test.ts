import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { onSessionEnd, shop } from '@/lib/shop-api';

const good = (data: unknown) => Response.json({ status: 'success', status_code: 200, message: 'ok', data });
const bad = (status: number, code: string) =>
  Response.json({ status: 'failure', status_code: status, message: code, data: { code } }, { status });
const number = z.object({ n: z.number() });

/** Answers by address. The session is over until it is renewed. */
function api({ renews = true } = {}) {
  let signedIn = false;
  const send = vi.fn(async (url: string) => {
    if (url.endsWith('/auth/refresh')) {
      await Promise.resolve();
      signedIn = renews;
      return renews ? good({}) : bad(401, 'SESSION_ENDED');
    }
    if (url.endsWith('/auth/login')) return bad(401, 'WRONG_CREDENTIALS');
    return signedIn ? good({ n: 1 }) : bad(401, 'SIGN_IN_REQUIRED');
  });
  vi.stubGlobal('fetch', send);
  return { send, renewals: () => send.mock.calls.filter(([url]) => url.endsWith('/auth/refresh')).length };
}

afterEach(() => vi.unstubAllGlobals());

describe('a session that ran out', () => {
  it('is renewed once for everybody who noticed, and they carry on', async () => {
    const { renewals } = api();
    expect(await Promise.all([shop('/cart', number), shop('/me', number), shop('/orders', number)])).toEqual([
      { n: 1 },
      { n: 1 },
      { n: 1 },
    ]);
    expect(renewals()).toBe(1);
  });

  it('is over when it cannot be renewed, and the pages hear about it', async () => {
    api({ renews: false });
    const heard = vi.fn();
    const stop = onSessionEnd(heard);
    await expect(shop('/cart', number)).rejects.toMatchObject({ status: 401, code: 'SIGN_IN_REQUIRED' });
    stop();
    expect(heard).toHaveBeenCalledOnce();
  });

  it('has nothing to do with a wrong password', async () => {
    const { renewals } = api();
    await expect(shop('/auth/login', number, { method: 'POST', body: {} })).rejects.toMatchObject({ code: 'WRONG_CREDENTIALS' });
    expect(renewals()).toBe(0);
  });
});

describe('what is sent', () => {
  it('is JSON, except a form with files in it', async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => good({ n: 1 }));
    vi.stubGlobal('fetch', send);
    await shop('/cart/items', number, { method: 'POST', body: { quantity: 1 } });
    await shop('/designs', number, { method: 'POST', body: new FormData() });
    const [json, form] = send.mock.calls.map(([, init]) => init);
    expect([json!.body, json!.headers]).toEqual(['{"quantity":1}', { 'content-type': 'application/json' }]);
    // The browser writes the boundary itself.
    expect(form).not.toHaveProperty('headers');
  });
});
