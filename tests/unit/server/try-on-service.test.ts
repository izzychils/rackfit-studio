import { describe, expect, it } from 'vitest';
import { TryOnError } from '@/domain/try-on/failures';
import { alice, bob, key, photo, setup } from './helpers';

const lilac = 'halo-bomber.lilac';
const code = (c: string) => expect.objectContaining({ code: c });

describe('TryOnService.create', () => {
  it('starts one job and spends one credit for repeated calls with one key', async () => {
    const { service, provider } = setup();
    const input = { variantId: lilac, idempotencyKey: key(1), photo: await photo() };
    const [a, b] = await Promise.all([service.create(alice, input), service.create(alice, input)]);
    const c = await service.create(alice, input);
    expect(new Set([a.id, b.id, c.id]).size).toBe(1);
    expect(provider.starts).toHaveLength(1);
    expect((await service.status(alice)).remaining).toBe(5);
  });

  it('sends the garment for the colour that was asked for', async () => {
    const { service, provider } = setup();
    await service.create(alice, { variantId: 'halo-bomber.ink', idempotencyKey: key(1), photo: await photo() });
    expect(provider.starts[0]?.title).toBe('Halo Bomber, Ink');
  });

  it('uploads each garment picture once', async () => {
    const { service, provider } = setup();
    await service.create(alice, { variantId: lilac, idempotencyKey: key(1), photo: await photo() });
    await service.create(bob, { variantId: lilac, idempotencyKey: key(2), photo: await photo() });
    expect(provider.uploads).toBe(3);
    expect(provider.starts[0]?.garmentImageId).toBe(provider.starts[1]?.garmentImageId);
  });

  it('keeps the provider key and the quota when a failed start is retried', async () => {
    const { service, provider } = setup();
    const input = { variantId: lilac, idempotencyKey: key(1), photo: await photo() };
    provider.failStart = new TryOnError('PROVIDER_UNAVAILABLE');
    await expect(service.create(alice, input)).rejects.toEqual(code('PROVIDER_UNAVAILABLE'));
    expect((await service.status(alice)).remaining).toBe(6);
    provider.failStart = null;
    await service.create(alice, input);
    const other = setup();
    await other.service.create(alice, input);
    expect(provider.starts[0]?.idempotencyKey).toBe(other.provider.starts[0]?.idempotencyKey);
  });

  it('does not refund a running job when the session is cleared mid-upload', async () => {
    const { service, provider } = setup();
    const upload = provider.uploadImage.bind(provider);
    provider.uploadImage = async () => {
      await service.clearSession(alice.sessionId);
      return upload();
    };
    await expect(service.create(alice, { variantId: lilac, idempotencyKey: key(1), photo: await photo() })).rejects.toEqual(
      code('NOT_FOUND'),
    );
    expect(provider.starts).toHaveLength(1);
    expect((await service.status(alice)).remaining).toBe(5);
  });

  it('shows the winning job to a duplicate that arrives before the provider answers', async () => {
    const { service, provider, store } = setup();
    const input = { variantId: lilac, idempotencyKey: key(1), photo: await photo() };
    let duplicate: Promise<{ id: string }> | undefined;
    const claim = store.claim.bind(store);
    store.claim = async (k, v, ttl) => {
      const won = await claim(k, v, ttl);
      // The moment the key is taken is the worst time for a second click.
      if (won && k.startsWith('idempotency:')) duplicate ??= service.create(alice, input);
      return won;
    };
    const first = await service.create(alice, input);
    expect((await duplicate)?.id).toBe(first.id);
    expect(provider.starts).toHaveLength(1);
  });

  it.each([
    ['an unknown piece', 'missing.lilac'],
    ['a shoe, which the provider does not cover', 'orbit-low.bone-lilac'],
  ])('refuses %s', async (_name, variantId) => {
    const { service } = setup();
    await expect(service.create(alice, { variantId, idempotencyKey: key(1), photo: await photo() })).rejects.toEqual(
      code('PRODUCT_UNAVAILABLE'),
    );
  });

  it('says so when no provider is set up', async () => {
    const { service } = setup({}, null);
    expect(await service.status(alice)).toEqual({ mode: 'off', remaining: 0 });
    await expect(service.create(alice, { variantId: lilac, idempotencyKey: key(1), photo: await photo() })).rejects.toEqual(
      code('PROVIDER_NOT_CONFIGURED'),
    );
  });

  it('stops at the session limit without touching the provider', async () => {
    const { service, provider } = setup({ sessionDaily: 1 });
    await service.create(alice, { variantId: lilac, idempotencyKey: key(1), photo: await photo() });
    await expect(service.create(alice, { variantId: lilac, idempotencyKey: key(2), photo: await photo() })).rejects.toEqual(
      code('QUOTA_REACHED'),
    );
    expect(provider.starts).toHaveLength(1);
    await service.create(bob, { variantId: lilac, idempotencyKey: key(3), photo: await photo() });
  });

  it('protects the credit reserve across sessions', async () => {
    const { service } = setup({ globalDaily: 1 });
    await service.create(alice, { variantId: lilac, idempotencyKey: key(1), photo: await photo() });
    await expect(service.create(bob, { variantId: lilac, idempotencyKey: key(2), photo: await photo() })).rejects.toEqual(
      code('QUOTA_REACHED'),
    );
  });
});

describe('TryOnService.get', () => {
  const started = async () => {
    const all = setup();
    const job = await all.service.create(alice, { variantId: lilac, idempotencyKey: key(1), photo: await photo() });
    return { ...all, job };
  };

  it('publishes a result without exposing the provider', async () => {
    const { service, provider, job } = await started();
    provider.status = { status: 'success', resultUrl: 'https://provider.example/secret' };
    const view = await service.get(alice.sessionId, job.id);
    expect(view).toMatchObject({ status: 'ready', imageUrl: `/api/v1/try-ons/${job.id}/image`, variantId: lilac });
    expect(JSON.stringify(view)).not.toMatch(/provider/);
  });

  it('hides a job from every other session', async () => {
    const { service, job } = await started();
    await expect(service.get(bob.sessionId, job.id)).rejects.toEqual(code('NOT_FOUND'));
    await expect(service.openImage(bob.sessionId, job.id)).rejects.toEqual(code('NOT_FOUND'));
  });

  it('gives the try back when the provider fails', async () => {
    const { service, provider, job } = await started();
    expect((await service.status(alice)).remaining).toBe(5);
    provider.status = { status: 'failed', message: 'internal detail' };
    const view = await service.get(alice.sessionId, job.id);
    expect(view.failure?.code).toBe('GENERATION_FAILED');
    expect(JSON.stringify(view)).not.toContain('internal detail');
    expect((await service.status(alice)).remaining).toBe(6);
  });

  it('gives up on a job that never finishes', async () => {
    const { service, job, clock } = await started();
    clock.now += 5 * 60 * 1000;
    expect((await service.get(alice.sessionId, job.id)).failure?.code).toBe('TIMED_OUT');
    // It may still finish at the provider, so the try is not given back.
    expect((await service.status(alice)).remaining).toBe(5);
  });

  it('cuts off access as soon as the session is cleared', async () => {
    const { service, provider, job } = await started();
    provider.status = { status: 'success', resultUrl: 'https://provider.example/x' };
    await service.get(alice.sessionId, job.id);
    expect(await service.clearSession(alice.sessionId)).toBe(1);
    await expect(service.openImage(alice.sessionId, job.id)).rejects.toEqual(code('NOT_FOUND'));
  });
});
