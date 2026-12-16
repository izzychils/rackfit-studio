import { TryOnError } from '../domain/try-on/failures.ts';
import type { Store } from './store/types.ts';

export interface QuotaLimits {
  sessionDaily: number;
  clientDaily: number;
  globalDaily: number;
  globalMinute: number;
}

export interface Caller {
  sessionId: string;
  clientId: string;
}

/** Counter keys a start was charged to. Holds no raw address. */
export type QuotaReceipt = readonly string[];

const DAY = 24 * 60 * 60;

/** Counts starts, not clicks. A start that fails is given back. */
export class Quota {
  readonly #store: Store;
  readonly #limits: QuotaLimits;
  readonly #now: () => number;

  constructor(store: Store, limits: QuotaLimits, now: () => number = Date.now) {
    this.#store = store;
    this.#limits = limits;
    this.#now = now;
  }

  #keys(caller: Caller) {
    const day = new Date(this.#now()).toISOString().slice(0, 10);
    return {
      session: `quota:session:${caller.sessionId}:${day}`,
      client: `quota:client:${caller.clientId}:${day}`,
      global: `quota:global:${day}`,
      minute: `quota:minute:${Math.floor(this.#now() / 60_000)}`,
    };
  }

  /** Takes one try-on, or throws without taking any. Returns a receipt. */
  async take(caller: Caller): Promise<QuotaReceipt> {
    const k = this.#keys(caller);
    const steps = [
      { key: k.minute, ttl: 120, limit: this.#limits.globalMinute, code: 'RATE_LIMITED', refundable: false },
      { key: k.session, ttl: DAY, limit: this.#limits.sessionDaily, code: 'QUOTA_REACHED', refundable: true },
      { key: k.client, ttl: DAY, limit: this.#limits.clientDaily, code: 'QUOTA_REACHED', refundable: true },
      { key: k.global, ttl: DAY, limit: this.#limits.globalDaily, code: 'QUOTA_REACHED', refundable: true },
    ] as const;
    const taken: (typeof steps)[number][] = [];
    const giveBack = async (which: typeof taken) => {
      await Promise.all(which.map((s) => this.#store.increment(s.key, s.ttl, -1)));
    };
    for (const step of steps) {
      taken.push(step);
      // Increment first and check after: two requests can never both take the last one.
      if ((await this.#store.increment(step.key, step.ttl)) > step.limit) {
        await giveBack(taken);
        throw new TryOnError(
          step.code,
          step.code === 'RATE_LIMITED' ? { retryAfterSeconds: 60 - (Math.floor(this.#now() / 1000) % 60) } : {},
        );
      }
    }
    return taken.filter((s) => s.refundable).map((s) => s.key);
  }

  /** Gives back a start that produced nothing. The per-minute count stays. */
  async refund(receipt: QuotaReceipt): Promise<void> {
    await Promise.all(receipt.map((key) => this.#store.increment(key, DAY, -1)));
  }

  async remaining(caller: Caller | null): Promise<number> {
    const k = this.#keys(caller ?? { sessionId: '-', clientId: '-' });
    const [session, client, global] = await Promise.all([
      caller ? this.#store.count(k.session) : 0,
      caller ? this.#store.count(k.client) : 0,
      this.#store.count(k.global),
    ]);
    return Math.max(
      0,
      Math.min(this.#limits.sessionDaily - session, this.#limits.clientDaily - client, this.#limits.globalDaily - global),
    );
  }
}
