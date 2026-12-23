import sharp from 'sharp';
import { wardrobe as catalog } from '@/content';
import { silentLogger } from '@/server/log';
import type { ProviderStatus, TryOnProvider } from '@/server/providers/types';
import { Quota, type QuotaLimits } from '@/server/quota';
import { MemoryStore } from '@/server/store/memory';
import { TryOnService } from '@/server/try-on-service';

export const photo = (width = 600, height = 800, format: 'jpeg' | 'png' | 'webp' = 'jpeg') =>
  sharp({ create: { width, height, channels: 3, background: '#887766' } })
    .toFormat(format)
    .toBuffer();

export const alice = { sessionId: 'alice', clientId: 'client-a' };
export const bob = { sessionId: 'bob', clientId: 'client-b' };
export const key = (n: number) => `idempotency-key-${String(n).padStart(4, '0')}`;

export class FakeProvider implements TryOnProvider {
  readonly mode = 'live';
  readonly imageTtlSeconds = 86_400;
  uploads = 0;
  starts: { garmentImageId: string; title: string; idempotencyKey: string }[] = [];
  status: ProviderStatus = { status: 'pending' };
  failStart: Error | null = null;

  async uploadImage() {
    return `img_${++this.uploads}`;
  }
  async start(input: { garmentImageId: string; title: string; idempotencyKey: string }) {
    if (this.failStart) throw this.failStart;
    this.starts.push(input);
    return { id: `provider-${this.starts.length}` };
  }
  async check() {
    return this.status;
  }
  async openResult() {
    return { body: new Blob(['image']).stream() as ReadableStream<Uint8Array>, contentType: 'image/jpeg' };
  }
}

export function setup(limits: Partial<QuotaLimits> = {}, provider: FakeProvider | null = new FakeProvider()) {
  const clock = { now: Date.UTC(2026, 11, 20, 12) };
  const now = () => clock.now;
  const store = new MemoryStore(now);
  const quota = new Quota(store, { sessionDaily: 6, clientDaily: 20, globalDaily: 35, globalMinute: 8, ...limits }, now);
  const garments = { read: async (id: string) => ({ bytes: Buffer.from(id), hash: id }) };
  const service = new TryOnService({ catalog, store, quota, garments, provider, log: silentLogger, now });
  return { service, store, quota, provider: provider as FakeProvider, clock };
}
