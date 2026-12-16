import type { Store } from './types.ts';

interface Entry {
  value: unknown;
  expiresAt: number;
}

/**
 * Keeps everything in this process. Right for local work, tests and a single
 * server. With several instances each one would see different jobs, so use the
 * Redis store there.
 */
export class MemoryStore implements Store {
  readonly #entries = new Map<string, Entry>();
  readonly #now: () => number;

  constructor(now: () => number = Date.now) {
    this.#now = now;
  }

  #read(key: string): Entry | undefined {
    const entry = this.#entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt > this.#now()) return entry;
    this.#entries.delete(key);
    return undefined;
  }

  #write(key: string, value: unknown, ttlSeconds: number): void {
    // Sweep now and then, so abandoned sessions do not pile up.
    if (this.#entries.size > 0 && this.#entries.size % 500 === 0) for (const k of [...this.#entries.keys()]) this.#read(k);
    this.#entries.set(key, { value: structuredClone(value), expiresAt: this.#now() + ttlSeconds * 1000 });
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.#read(key);
    return entry ? (structuredClone(entry.value) as T) : null;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    this.#write(key, value, ttlSeconds);
  }

  async claim(key: string, value: unknown, ttlSeconds: number): Promise<boolean> {
    if (this.#read(key)) return false;
    this.#write(key, value, ttlSeconds);
    return true;
  }

  async increment(key: string, ttlSeconds: number, by = 1): Promise<number> {
    const entry = this.#read(key);
    if (!entry) {
      this.#write(key, by, ttlSeconds);
      return by;
    }
    entry.value = (entry.value as number) + by;
    return entry.value as number;
  }

  async count(key: string): Promise<number> {
    return (this.#read(key)?.value as number | undefined) ?? 0;
  }

  async addMember(key: string, member: string, ttlSeconds: number): Promise<void> {
    const current = (this.#read(key)?.value as string[] | undefined) ?? [];
    this.#write(key, [...new Set([...current, member])], ttlSeconds);
  }

  async members(key: string): Promise<string[]> {
    return [...((this.#read(key)?.value as string[] | undefined) ?? [])];
  }

  async delete(...keys: string[]): Promise<void> {
    for (const key of keys) this.#entries.delete(key);
  }
}
