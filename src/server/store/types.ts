/**
 * The only persistence the app needs: small JSON records that expire. Anything
 * that can do this (Redis, a KV service, a table with a TTL) can back it.
 */
export interface Store {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  /** Writes only if the key is free. Returns whether this caller got it. */
  claim(key: string, value: unknown, ttlSeconds: number): Promise<boolean>;
  /** Adds `by` to a counter that expires `ttlSeconds` after it was first used. */
  increment(key: string, ttlSeconds: number, by?: number): Promise<number>;
  count(key: string): Promise<number>;
  addMember(key: string, member: string, ttlSeconds: number): Promise<void>;
  members(key: string): Promise<string[]>;
  delete(...keys: string[]): Promise<void>;
}
