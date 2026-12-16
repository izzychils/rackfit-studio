import { describe, expect, it, vi } from 'vitest';
import { parseEnv } from '@/server/env';
import { Sessions } from '@/server/session';
import { MemoryStore } from '@/server/store/memory';
import { RedisStore } from '@/server/store/redis';

describe('parseEnv', () => {
  it('works with nothing set, so a fresh clone runs', () => {
    const env = parseEnv({});
    expect(env.PHOTO_PROVIDER).toBe('clothsy');
    expect(env.CLOTHSY_API_KEY).toBeUndefined();
  });

  it('insists on a session secret before spending credits in production', () => {
    expect(() => parseEnv({ NODE_ENV: 'production', CLOTHSY_API_KEY: 'k' })).toThrow(/SESSION_SECRET is required/);
  });

  it('names the variable but never repeats its value', () => {
    expect(() => parseEnv({ SESSION_SECRET: 'hunter2' })).toThrow(/SESSION_SECRET/);
    expect(() => parseEnv({ SESSION_SECRET: 'hunter2' })).not.toThrow(/hunter2/);
  });
});

describe('Sessions', () => {
  const secret = 's'.repeat(32);

  it('reads back its own token and nothing else', () => {
    const sessions = new Sessions(secret);
    const { session, token } = sessions.create();
    expect(sessions.read(token)).toEqual(session);
    const [id, expires, signature] = token.split('.');
    for (const bad of [
      undefined,
      '',
      'a.b.c',
      `other.${expires}.${signature}`,
      `${id}.${Number(expires) + 1}.${signature}`,
      `${token}.x`,
    ])
      expect(sessions.read(bad)).toBeNull();
    expect(new Sessions('t'.repeat(32)).read(token)).toBeNull();
  });

  it('expires after a day', () => {
    let now = 0;
    const sessions = new Sessions(secret, () => now);
    const { token } = sessions.create();
    now = 24 * 60 * 60 * 1000 + 1;
    expect(sessions.read(token)).toBeNull();
  });
});

describe('MemoryStore', () => {
  it('lets only one caller claim a key until it expires', async () => {
    let now = 0;
    const store = new MemoryStore(() => now);
    expect(await store.claim('k', 1, 10)).toBe(true);
    expect(await store.claim('k', 2, 10)).toBe(false);
    now = 10_001;
    expect(await store.claim('k', 3, 10)).toBe(true);
  });

  it('counts in a fixed window', async () => {
    let now = 0;
    const store = new MemoryStore(() => now);
    await store.increment('n', 10);
    now = 9000;
    expect(await store.increment('n', 10)).toBe(2);
    now = 10_001;
    expect(await store.count('n')).toBe(0);
  });
});

describe('RedisStore', () => {
  it('speaks the REST protocol', async () => {
    const send = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json([{ result: 'OK' }]));
    const store = new RedisStore('https://redis.example/', 'token', send as unknown as typeof fetch);
    expect(await store.claim('k', { a: 1 }, 60)).toBe(true);
    const [url, init] = send.mock.calls[0]!;
    expect(url).toBe('https://redis.example/multi-exec');
    expect(JSON.parse(init!.body as string)).toEqual([['SET', 'k', '{"a":1}', 'EX', 60, 'NX']]);
  });

  it('reports a command error instead of returning it', async () => {
    const store = new RedisStore('https://redis.example', 'token', (async () =>
      Response.json([{ error: 'WRONGTYPE' }])) as unknown as typeof fetch);
    await expect(store.get('k')).rejects.toThrow(/WRONGTYPE/);
  });
});
