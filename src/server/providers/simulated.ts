import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { TryOnError } from '../../domain/try-on/failures.ts';
import type { ProviderStatus, TryOnProvider } from './types.ts';

/**
 * Lets the whole flow run without a key or credits. It pastes the garment next
 * to the photo under a banner that says what it is, so a screenshot of it can
 * never pass for a Clothsy result.
 */
export class SimulatedProvider implements TryOnProvider {
  readonly mode = 'simulated';
  readonly imageTtlSeconds = 60 * 60;
  readonly #images = new Map<string, Buffer>();
  readonly #jobs = new Map<string, { person: string; garment: string; readyAt: number }>();
  readonly #byKey = new Map<string, string>();
  readonly #delayMs: number;

  constructor(delayMs = 2500) {
    this.#delayMs = delayMs;
  }

  async uploadImage(image: Buffer): Promise<string> {
    const id = `img_${randomUUID()}`;
    this.#images.set(id, image);
    return id;
  }

  async start(input: { personImageId: string; garmentImageId: string; idempotencyKey: string }): Promise<{ id: string }> {
    const known = this.#byKey.get(input.idempotencyKey);
    if (known) return { id: known };
    const id = randomUUID();
    this.#jobs.set(id, { person: input.personImageId, garment: input.garmentImageId, readyAt: Date.now() + this.#delayMs });
    this.#byKey.set(input.idempotencyKey, id);
    return { id };
  }

  async check(id: string): Promise<ProviderStatus> {
    const job = this.#jobs.get(id);
    if (!job) throw new TryOnError('EXPIRED');
    return Date.now() < job.readyAt ? { status: 'pending' } : { status: 'success', resultUrl: `simulated:${id}` };
  }

  async openResult(resultUrl: string): Promise<{ body: ReadableStream<Uint8Array>; contentType: string }> {
    const job = this.#jobs.get(resultUrl.replace('simulated:', ''));
    const person = job && this.#images.get(job.person);
    const garment = job && this.#images.get(job.garment);
    if (!person || !garment) throw new TryOnError('EXPIRED');
    const { width, height } = await sharp(person).metadata();
    const inset = Math.round(width * 0.42);
    const banner = Math.round(width * 0.09);
    const label = `<svg width="${width}" height="${banner}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#1d1824"/><text x="50%" y="62%" font-family="sans-serif" font-size="${Math.round(banner * 0.38)}" fill="#fff" text-anchor="middle">SIMULATED. NOT A TRY-ON RESULT.</text></svg>`;
    const jpeg = await sharp(person)
      .composite([
        {
          input: await sharp(garment).resize({ width: inset, height: inset, fit: 'inside' }).png().toBuffer(),
          gravity: 'southeast',
        },
        { input: Buffer.from(label), top: Math.max(0, height - banner), left: 0 },
      ])
      .jpeg({ quality: 85 })
      .toBuffer();
    return { body: new Blob([new Uint8Array(jpeg)]).stream(), contentType: 'image/jpeg' };
  }
}
