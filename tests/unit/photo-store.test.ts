import { describe, expect, it, vi } from 'vitest';
import type { TryOnView } from '@/domain/try-on/contract';
import { PhotoFailure, type PhotoApi } from '@/features/photo/client';
import { createPhotoStore } from '@/features/photo/store';

const view = (id: string, change: Partial<TryOnView> = {}): TryOnView => ({
  id,
  status: 'pending',
  variantId: 'halo-bomber.lilac',
  imageUrl: null,
  simulated: false,
  failure: null,
  createdAt: '2026-12-15T00:00:00.000Z',
  expiresAt: '2026-12-15T23:00:00.000Z',
  ...change,
});
const ready = (id: string) => view(id, { status: 'ready', imageUrl: `/api/v1/try-ons/${id}/image` });

function setup(api: Partial<PhotoApi>) {
  const full: PhotoApi = {
    start: async () => view('job'),
    check: async (id) => ready(id),
    status: async () => ({ mode: 'live', remaining: 3, signInFirst: false }),
    clear: async () => {},
    ...api,
  };
  let n = 0;
  const store = createPhotoStore({ api: full, sleep: async () => {}, newKey: () => `key-${++n}`, now: () => 0 });
  const release = vi.fn();
  store.getState().usePhoto({ blob: new Blob(['x']), url: 'blob:x', width: 1, height: 1, release });
  return { store, release };
}

describe('photo try-ons', () => {
  it('sends one request for a double click', async () => {
    const start = vi.fn(async () => view('job'));
    const { store } = setup({ start });
    await Promise.all([store.getState().run('a.b'), store.getState().run('a.b')]);
    expect(start).toHaveBeenCalledTimes(1);
    expect(store.getState().attempts['a.b']).toMatchObject({ phase: 'ready' });
  });

  it('files a slow result under the colour it was made for', async () => {
    const finish: Record<string, () => void> = {};
    const { store } = setup({
      start: async ({ variantId }) => view(variantId),
      check: (id) => new Promise((done) => (finish[id] = () => done(ready(id)))),
    });
    const first = store.getState().run('bomber.lilac');
    const second = store.getState().run('bomber.ink');
    await vi.waitFor(() => expect(Object.keys(finish)).toHaveLength(2));
    finish['bomber.ink']!();
    await second;
    finish['bomber.lilac']!();
    await first;
    const { attempts } = store.getState();
    expect(attempts['bomber.ink']).toMatchObject({ phase: 'ready', view: { id: 'bomber.ink' } });
    expect(attempts['bomber.lilac']).toMatchObject({ phase: 'ready', view: { id: 'bomber.lilac' } });
  });

  it('reuses the key when the request itself failed', async () => {
    const keys: string[] = [];
    const { store } = setup({
      start: async ({ key }) => {
        keys.push(key);
        if (keys.length === 1) throw new PhotoFailure('OFFLINE', 'offline', true);
        return view('job');
      },
    });
    await store.getState().run('a.b');
    await store.getState().run('a.b');
    expect(keys).toEqual(['key-1', 'key-1']);
  });

  it('uses a new key after a job ran and failed', async () => {
    const keys: string[] = [];
    const failed = view('job', { status: 'failed', failure: { code: 'GENERATION_FAILED', message: 'no', retryable: true } });
    const { store } = setup({
      start: async ({ key }) => {
        keys.push(key);
        return view('job');
      },
      check: async () => failed,
    });
    await store.getState().run('a.b');
    await store.getState().run('a.b');
    expect(keys).toEqual(['key-1', 'key-2']);
  });

  it('makes keys the server accepts without needing a secure address', async () => {
    const keys: string[] = [];
    const api: PhotoApi = {
      start: async ({ key }) => {
        keys.push(key);
        return ready('job');
      },
      check: async (id) => ready(id),
      status: async () => ({ mode: 'live', remaining: 3, signInFirst: false }),
      clear: async () => {},
    };
    // What a phone sees at http://192.168.x.x: no randomUUID.
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });
    const store = createPhotoStore({ api });
    store.getState().usePhoto({ blob: new Blob(['x']), url: 'blob:x', width: 1, height: 1, release: () => {} });
    await store.getState().run('a.b');
    await store.getState().run('a.b');
    vi.unstubAllGlobals();
    expect(new Set(keys).size).toBe(2);
    for (const key of keys) expect(key).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
  });

  it('ignores an answer that arrives after the photo was replaced', async () => {
    let finish = () => {};
    const { store, release } = setup({ check: (id) => new Promise((done) => (finish = () => done(ready(id)))) });
    const run = store.getState().run('a.b');
    await vi.waitFor(() => expect(store.getState().attempts['a.b']?.phase).toBe('waiting'));
    await Promise.resolve();
    store.getState().usePhoto({ blob: new Blob(['y']), url: 'blob:y', width: 1, height: 1, release: () => {} });
    finish();
    await run;
    expect(store.getState().attempts).toEqual({});
    expect(release).toHaveBeenCalledOnce();
  });

  it('survives a few dropped polls', async () => {
    let calls = 0;
    const { store } = setup({
      check: async (id) => {
        if (++calls < 4) throw new PhotoFailure('OFFLINE', 'offline', true);
        return ready(id);
      },
    });
    await store.getState().run('a.b');
    expect(store.getState().attempts['a.b']).toMatchObject({ phase: 'ready' });
  });

  it('forgets everything on clear', async () => {
    const clear = vi.fn(async () => {});
    const { store, release } = setup({ clear });
    await store.getState().run('a.b');
    await store.getState().clear();
    expect(store.getState()).toMatchObject({ photo: null, attempts: {} });
    expect(clear).toHaveBeenCalledOnce();
    expect(release).toHaveBeenCalledOnce();
  });
});
