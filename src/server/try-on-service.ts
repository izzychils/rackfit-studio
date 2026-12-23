import { createHash, randomUUID } from 'node:crypto';
import type { Catalog } from '../domain/catalog/catalog.ts';
import { CONSENT_VERSION, type FailureCode, type PhotoStatus, type TryOnView } from '../domain/try-on/contract.ts';
import { FAILURES, TryOnError } from '../domain/try-on/failures.ts';
import { API } from '../domain/try-on/wire.ts';
import type { GarmentImages } from './garment-images.ts';
import type { Logger } from './log.ts';
import { sanitizePhoto } from './photo.ts';
import type { TryOnProvider } from './providers/types.ts';
import type { Caller, Quota, QuotaReceipt } from './quota.ts';
import type { Store } from './store/types.ts';

/** Stored per job. Deliberately has no photo, filename or network address. */
interface JobRecord {
  id: string;
  sessionId: string;
  variantId: string;
  consentVersion: string;
  providerJobId: string | null;
  simulated: boolean;
  status: 'pending' | 'ready' | 'failed';
  failure: FailureCode | null;
  resultUrl: string | null;
  /** What this start was counted against, so a failure can be given back. */
  receipt: QuotaReceipt;
  createdAt: number;
  expiresAt: number;
}

/** Provider links last 24 hours. Expire first, so we never offer a dead one. */
const JOB_SECONDS = 23 * 60 * 60;
const GIVE_UP_AFTER_MS = 4 * 60 * 1000;
const POLL_SECONDS = 2;

const jobKey = (id: string) => `job:${id}`;
const sessionJobsKey = (sessionId: string) => `session:${sessionId}:jobs`;
const idempotencyRecord = (sessionId: string, key: string) => `idempotency:${sessionId}:${key}`;

export interface CreateTryOn {
  variantId: string;
  idempotencyKey: string;
  photo: Uint8Array;
}

export interface TryOnServiceDeps {
  catalog: Catalog;
  store: Store;
  quota: Quota;
  garments: GarmentImages;
  /** Null when photo try-on has not been configured. */
  provider: TryOnProvider | null;
  log: Logger;
  now?: () => number;
}

export class TryOnService {
  readonly #deps: Required<TryOnServiceDeps>;

  constructor(deps: TryOnServiceDeps) {
    this.#deps = { now: Date.now, ...deps };
  }

  async status(caller: Caller | null): Promise<PhotoStatus> {
    const { provider, quota } = this.#deps;
    if (!provider) return { mode: 'off', remaining: 0 };
    return { mode: provider.mode, remaining: await quota.remaining(caller) };
  }

  /**
   * Starts one generation per idempotency key. Repeating a call with the same
   * key returns the same job, so a double click or a lost response cannot spend
   * a second credit.
   */
  async create(caller: Caller, input: CreateTryOn): Promise<TryOnView> {
    const { catalog, store, quota, provider, log } = this.#deps;
    if (!provider) throw new TryOnError('PROVIDER_NOT_CONFIGURED');

    const variant = catalog.findVariant(input.variantId);
    if (!variant?.colorway.available || !variant.product.modes.includes('photo')) throw new TryOnError('PRODUCT_UNAVAILABLE');

    const claim = idempotencyRecord(caller.sessionId, input.idempotencyKey);
    const earlier = await store.get<string>(claim);
    if (earlier) return this.get(caller.sessionId, earlier);

    // Check the photo before claiming anything, so a bad file costs nothing.
    const photo = await sanitizePhoto(input.photo);

    const id = randomUUID();
    const createdAt = this.#deps.now();
    const job: JobRecord = {
      id,
      sessionId: caller.sessionId,
      variantId: input.variantId,
      consentVersion: CONSENT_VERSION,
      providerJobId: null,
      simulated: provider.mode === 'simulated',
      status: 'pending',
      failure: null,
      resultUrl: null,
      receipt: [],
      createdAt,
      expiresAt: createdAt + JOB_SECONDS * 1000,
    };
    // The record goes in before the claim, so anyone who loses the claim can
    // already read the job that won it.
    await store.set(jobKey(id), job, JOB_SECONDS);
    if (!(await store.claim(claim, id, JOB_SECONDS))) {
      await store.delete(jobKey(id));
      const winner = await store.get<string>(claim);
      if (winner) return this.get(caller.sessionId, winner);
      throw new TryOnError('RATE_LIMITED', { retryAfterSeconds: 2 });
    }

    let started = false;
    try {
      job.receipt = await quota.take(caller);
      await store.addMember(sessionJobsKey(caller.sessionId), id, JOB_SECONDS);
      const [personImageId, garmentImageId] = await Promise.all([
        provider.uploadImage(photo, 'image/jpeg'),
        this.#garmentImageId(provider, input.variantId),
      ]);
      const { id: providerJobId } = await provider.start({
        personImageId,
        garmentImageId,
        title: `${variant.product.name}, ${variant.colorway.label}`,
        idempotencyKey: createHash('sha256').update(`${caller.sessionId}:${input.idempotencyKey}`).digest('hex').slice(0, 48),
      });
      started = true;
      // The session may have been cleared while the upload was running.
      if (!(await store.get(jobKey(id)))) throw new TryOnError('NOT_FOUND');
      job.providerJobId = providerJobId;
      await store.set(jobKey(id), job, JOB_SECONDS);
      log.info('try-on started', { job: id, variant: input.variantId, mode: provider.mode });
      return this.#view(job);
    } catch (error) {
      // Free the key. The same photo can be retried, and the provider still
      // recognises its own key if the first call did reach it. Once a job is
      // running it costs a credit, so clearing the session does not refund it.
      await Promise.allSettled([started ? null : quota.refund(job.receipt), store.delete(claim, jobKey(id))]);
      const failure = error instanceof TryOnError ? error : new TryOnError('INTERNAL', { cause: error });
      log.warn('try-on not started', { job: id, variant: input.variantId, code: failure.code });
      throw failure;
    }
  }

  async get(sessionId: string, id: string): Promise<TryOnView> {
    const { store, provider, log, now } = this.#deps;
    const job = await this.#own(sessionId, id);
    if (job.status !== 'pending') return this.#view(job);

    if (now() - job.createdAt > GIVE_UP_AFTER_MS) return this.#finish(job, { status: 'failed', failure: 'TIMED_OUT' });
    if (!provider || !job.providerJobId) return this.#view(job);
    // Several tabs may ask at once. Only one of them reaches the provider.
    if (!(await store.claim(`poll:${id}`, 1, POLL_SECONDS))) return this.#view(job);

    try {
      const result = await provider.check(job.providerJobId);
      if (result.status === 'pending') return this.#view(job);
      if (result.status === 'success') return await this.#finish(job, { status: 'ready', resultUrl: result.resultUrl });
      return await this.#finish(job, { status: 'failed', failure: 'GENERATION_FAILED' });
    } catch (error) {
      const code = error instanceof TryOnError ? error.code : 'INTERNAL';
      if (code === 'EXPIRED') return this.#finish(job, { status: 'failed', failure: 'EXPIRED' });
      // One failed check says nothing about the job. Leave it pending.
      log.warn('try-on check failed', { job: id, code });
      return this.#view(job);
    }
  }

  async openImage(sessionId: string, id: string): Promise<{ body: ReadableStream<Uint8Array>; contentType: string }> {
    const job = await this.#own(sessionId, id);
    if (job.status !== 'ready' || !job.resultUrl || !this.#deps.provider) throw new TryOnError('NOT_FOUND');
    return this.#deps.provider.openResult(job.resultUrl);
  }

  /** Removes every record for this session. Returns how many jobs were cleared. */
  async clearSession(sessionId: string): Promise<number> {
    const { store, log } = this.#deps;
    const ids = await store.members(sessionJobsKey(sessionId));
    await store.delete(...ids.map(jobKey), sessionJobsKey(sessionId));
    log.info('session media cleared', { jobs: ids.length });
    return ids.length;
  }

  /** Someone else's job looks exactly like one that does not exist. */
  async #own(sessionId: string, id: string): Promise<JobRecord> {
    const job = await this.#deps.store.get<JobRecord>(jobKey(id));
    if (!job || job.sessionId !== sessionId) throw new TryOnError('NOT_FOUND');
    return job;
  }

  async #finish(job: JobRecord, change: Partial<JobRecord>): Promise<TryOnView> {
    const { store, quota, log, now } = this.#deps;
    // Clothsy returns the credit for a failure it reports. A job we stopped
    // waiting for may still finish and be charged, so that one still counts.
    const refunded = change.failure === 'GENERATION_FAILED';
    const done = { ...job, ...change, ...(refunded && { receipt: [] }) };
    const ttl = Math.max(1, Math.round((job.expiresAt - now()) / 1000));
    await store.set(jobKey(job.id), done, ttl);
    if (refunded) await quota.refund(job.receipt);
    log.info('try-on finished', {
      job: job.id,
      status: done.status,
      code: done.failure,
      seconds: Math.round((now() - job.createdAt) / 1000),
    });
    return this.#view(done);
  }

  /** Garment stills rarely change, so one upload serves every shopper that day. */
  async #garmentImageId(provider: TryOnProvider, variantId: string): Promise<string> {
    const { garments, store } = this.#deps;
    const image = await garments.read(variantId);
    const key = `garment:${provider.mode}:${image.hash}`;
    const known = await store.get<string>(key);
    if (known) return known;
    const id = await provider.uploadImage(image.bytes, 'image/png');
    await store.set(key, id, Math.floor(provider.imageTtlSeconds * 0.8));
    return id;
  }

  #view(job: JobRecord): TryOnView {
    const expired = job.expiresAt <= this.#deps.now();
    const status = expired ? 'expired' : job.status;
    const code = expired ? 'EXPIRED' : job.failure;
    return {
      id: job.id,
      status,
      variantId: job.variantId,
      imageUrl: status === 'ready' ? `${API}/try-ons/${job.id}/image` : null,
      simulated: job.simulated,
      failure: code ? { code, message: FAILURES[code].message, retryable: FAILURES[code].retryable } : null,
      createdAt: new Date(job.createdAt).toISOString(),
      expiresAt: new Date(job.expiresAt).toISOString(),
    };
  }
}
