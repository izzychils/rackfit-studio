import { z } from 'zod';
import type { FailureCode } from '../../domain/try-on/contract.ts';
import { TryOnError } from '../../domain/try-on/failures.ts';
import type { ProviderStatus, TryOnProvider } from './types.ts';

/** https://clothsyai.fabricvton.com/docs/api, checked 15 December 2026. */

const uploadResponse = z.object({ id: z.string().startsWith('img_') });
const startResponse = z.object({ id: z.string().min(1) });
const statusResponse = z.object({
  status: z.enum(['pending', 'success', 'failed']),
  resultUrl: z.string().nullish(),
  message: z.string().optional(),
});
const errorResponse = z.object({ code: z.string() });

/** Provider codes a shopper can act on. Everything else falls back to status. */
const BY_CODE: Record<string, FailureCode> = {
  UNSUPPORTED_IMAGE: 'UNSUPPORTED_IMAGE',
  IMAGE_TOO_LARGE: 'IMAGE_TOO_LARGE',
  PERSON_PHOTO_REJECTED: 'PHOTO_REJECTED',
  IMAGE_REJECTED: 'PHOTO_REJECTED',
  GARMENT_REJECTED: 'GARMENT_REJECTED',
  CONSENT_REQUIRED: 'CONSENT_REQUIRED',
  INSUFFICIENT_CREDITS: 'PROVIDER_OUT_OF_CREDITS',
  INVALID_API_KEY: 'PROVIDER_NOT_CONFIGURED',
  RATE_LIMITED: 'RATE_LIMITED',
  NOT_FOUND: 'EXPIRED',
};

const RETRY_STATUS = new Set([429, 500, 502, 503]);
const RESULT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface ClothsyOptions {
  apiKey: string;
  baseUrl: string;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export class ClothsyProvider implements TryOnProvider {
  readonly mode = 'live';
  readonly imageTtlSeconds = 24 * 60 * 60;
  readonly #options: Required<ClothsyOptions>;

  constructor(options: ClothsyOptions) {
    this.#options = {
      fetch: globalThis.fetch,
      sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
      ...options,
      baseUrl: options.baseUrl.replace(/\/+$/, ''),
    };
  }

  /** `attempts` counts the first try. A retry sends the same body and key. */
  async #request<T>(path: string, init: () => RequestInit, schema: z.ZodType<T>, attempts = 3): Promise<T> {
    const { apiKey, baseUrl, fetch: send, sleep } = this.#options;
    for (let attempt = 1; ; attempt++) {
      const last = attempt >= attempts;
      const backoff = 1000 * 2 ** (attempt - 1);
      let response: Response;
      try {
        const request = init();
        response = await send(`${baseUrl}${path}`, {
          ...request,
          headers: { ...request.headers, authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(20_000),
          redirect: 'error',
          cache: 'no-store',
        });
      } catch (cause) {
        if (last) throw new TryOnError('PROVIDER_UNAVAILABLE', { cause });
        await sleep(backoff);
        continue;
      }
      if (response.ok) {
        const parsed = schema.safeParse(await response.json().catch(() => undefined));
        if (!parsed.success) throw new TryOnError('PROVIDER_UNAVAILABLE', { cause: parsed.error });
        return parsed.data;
      }
      const retryAfter = Number(response.headers.get('retry-after')) || undefined;
      // Wait briefly in line, but hand a long wait back to the shopper.
      if (RETRY_STATUS.has(response.status) && !last && (retryAfter ?? 0) <= 5) {
        await sleep(retryAfter ? retryAfter * 1000 : backoff);
        continue;
      }
      throw await toTryOnError(response, retryAfter);
    }
  }

  async uploadImage(image: Buffer, contentType: 'image/jpeg' | 'image/png'): Promise<string> {
    const { id } = await this.#request(
      '/images',
      () => {
        const body = new FormData();
        const extension = contentType === 'image/png' ? 'png' : 'jpg';
        body.append('file', new Blob([new Uint8Array(image)], { type: contentType }), `image.${extension}`);
        return { method: 'POST', body };
      },
      uploadResponse,
    );
    return id;
  }

  start(input: {
    personImageId: string;
    garmentImageId: string;
    title: string;
    idempotencyKey: string;
  }): Promise<{ id: string }> {
    const body = JSON.stringify({
      personImageId: input.personImageId,
      garmentImageId: input.garmentImageId,
      title: input.title.slice(0, 120),
      consent: true,
    });
    return this.#request(
      '/tryons',
      () => ({ method: 'POST', body, headers: { 'content-type': 'application/json', 'idempotency-key': input.idempotencyKey } }),
      startResponse,
    );
  }

  async check(id: string): Promise<ProviderStatus> {
    // One attempt: the browser asks again in a few seconds anyway.
    const result = await this.#request(`/tryons/${encodeURIComponent(id)}`, () => ({ method: 'GET' }), statusResponse, 1);
    if (result.status === 'success') {
      if (!result.resultUrl || !this.#ownsUrl(result.resultUrl)) throw new TryOnError('PROVIDER_UNAVAILABLE');
      return { status: 'success', resultUrl: result.resultUrl };
    }
    return result.status === 'failed'
      ? { status: 'failed', ...(result.message && { message: result.message }) }
      : { status: 'pending' };
  }

  /** A result must come from Clothsy itself, never from a URL it passes along. */
  #ownsUrl(url: string): boolean {
    try {
      const { protocol, hostname } = new URL(url);
      const own = new URL(this.#options.baseUrl).hostname;
      const parent = own.split('.').slice(1).join('.');
      return protocol === 'https:' && (hostname === own || hostname === parent || hostname.endsWith(`.${parent}`));
    } catch {
      return false;
    }
  }

  async openResult(resultUrl: string): Promise<{ body: ReadableStream<Uint8Array>; contentType: string }> {
    if (!this.#ownsUrl(resultUrl)) throw new TryOnError('PROVIDER_UNAVAILABLE');
    let response: Response;
    try {
      response = await this.#options.fetch(resultUrl, {
        signal: AbortSignal.timeout(20_000),
        redirect: 'error',
        cache: 'no-store',
      });
    } catch (cause) {
      throw new TryOnError('PROVIDER_UNAVAILABLE', { cause });
    }
    if (response.status === 404 || response.status === 410) throw new TryOnError('EXPIRED');
    const contentType = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
    if (!response.ok || !response.body || !RESULT_TYPES.has(contentType)) throw new TryOnError('PROVIDER_UNAVAILABLE');
    return { body: response.body, contentType };
  }
}

async function toTryOnError(response: Response, retryAfterSeconds: number | undefined): Promise<TryOnError> {
  const parsed = errorResponse.safeParse(await response.json().catch(() => undefined));
  const known = parsed.success ? BY_CODE[parsed.data.code] : undefined;
  if (known) return new TryOnError(known, retryAfterSeconds ? { retryAfterSeconds } : {});
  if (response.status === 401) return new TryOnError('PROVIDER_NOT_CONFIGURED');
  if (response.status === 402) return new TryOnError('PROVIDER_OUT_OF_CREDITS');
  if (response.status === 413) return new TryOnError('IMAGE_TOO_LARGE');
  if (response.status === 429) return new TryOnError('RATE_LIMITED', retryAfterSeconds ? { retryAfterSeconds } : {});
  return new TryOnError('PROVIDER_UNAVAILABLE', { cause: new Error(`Provider answered ${response.status}`) });
}
