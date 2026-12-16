import type { Store } from './types.ts';

type Command = (string | number)[];

/**
 * Upstash-compatible Redis over HTTPS. Plain fetch, so it works in any runtime
 * and adds no dependency.
 */
export class RedisStore implements Store {
  readonly #url: string;
  readonly #token: string;
  readonly #fetch: typeof fetch;

  constructor(url: string, token: string, fetchImpl: typeof fetch = fetch) {
    this.#url = url.replace(/\/+$/, '');
    this.#token = token;
    this.#fetch = fetchImpl;
  }

  async #run(commands: Command[]): Promise<unknown[]> {
    const response = await this.#fetch(`${this.#url}/multi-exec`, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.#token}`, 'content-type': 'application/json' },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!response.ok) throw new Error(`Store request failed with ${response.status}`);
    const body = (await response.json()) as { result?: unknown; error?: string }[];
    const failed = body.find((r) => r.error !== undefined);
    if (failed) throw new Error(`Store command failed: ${failed.error}`);
    return body.map((r) => r.result);
  }

  async get<T>(key: string): Promise<T | null> {
    const [raw] = await this.#run([['GET', key]]);
    return typeof raw === 'string' ? (JSON.parse(raw) as T) : null;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await this.#run([['SET', key, JSON.stringify(value), 'EX', ttlSeconds]]);
  }

  async claim(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
    const [result] = await this.#run([['SET', key, JSON.stringify(value), 'EX', ttlSeconds, 'NX']]);
    return result === 'OK';
  }

  async increment(key: string, ttlSeconds: number, by = 1): Promise<number> {
    // NX keeps the original window instead of extending it on every hit.
    const [total] = await this.#run([
      ['INCRBY', key, by],
      ['EXPIRE', key, ttlSeconds, 'NX'],
    ]);
    return Number(total);
  }

  async count(key: string): Promise<number> {
    const [raw] = await this.#run([['GET', key]]);
    return raw === null || raw === undefined ? 0 : Number(raw);
  }

  async addMember(key: string, member: string, ttlSeconds: number): Promise<void> {
    await this.#run([
      ['SADD', key, member],
      ['EXPIRE', key, ttlSeconds],
    ]);
  }

  async members(key: string): Promise<string[]> {
    const [raw] = await this.#run([['SMEMBERS', key]]);
    return Array.isArray(raw) ? raw.map(String) : [];
  }

  async delete(...keys: string[]): Promise<void> {
    if (keys.length > 0) await this.#run([['DEL', ...keys]]);
  }
}
