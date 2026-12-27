import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export const newId = (prefix: string): string => `${prefix}_${randomBytes(12).toString('base64url')}`;
/** Long enough that nobody finds one by trying. */
export const newToken = (): string => randomBytes(32).toString('base64url');
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('base64url');

/** No 0, O, 1, I or L, so it survives being read out over the phone. */
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function newOrderNumber(): string {
  const part = () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
  return `RF-${part()}-${part()}`;
}

export function sameText(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Links to private pictures stop working after a while, and cannot be made up. */
export class LinkSigner {
  readonly #secret: string;
  constructor(secret: string) {
    this.#secret = secret;
  }
  #sign(id: string, until: number): string {
    return createHmac('sha256', this.#secret).update(`media:${id}:${until}`).digest('base64url').slice(0, 32);
  }
  link(id: string, now: Date, seconds = 6 * 60 * 60): string {
    // Rounded up, so the same picture keeps the same address for a while and can be cached.
    const until = Math.ceil(now.getTime() / 1000 / 3600) * 3600 + seconds;
    return `/api/shop/media/${id}?until=${until}&key=${this.#sign(id, until)}`;
  }
  accepts(id: string, until: string | null, key: string | null, now: Date): boolean {
    if (!until || !key || !/^\d{1,12}$/.test(until) || Number(until) * 1000 < now.getTime()) return false;
    return sameText(this.#sign(id, Number(until)), key);
  }
}
