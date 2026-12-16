import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_SECONDS = 24 * 60 * 60;

export interface Session {
  id: string;
  expiresAt: number;
}

/**
 * Anonymous, signed, one-day sessions. They exist to tie a try-on to the
 * browser that started it, so there is nothing personal in them.
 */
export class Sessions {
  readonly #secret: string;
  readonly #now: () => number;

  constructor(secret: string, now: () => number = Date.now) {
    this.#secret = secret;
    this.#now = now;
  }

  #sign(payload: string): string {
    return createHmac('sha256', this.#secret).update(`session:${payload}`).digest('base64url');
  }

  create(): { session: Session; token: string } {
    const session = { id: randomBytes(18).toString('base64url'), expiresAt: this.#now() + SESSION_SECONDS * 1000 };
    const payload = `${session.id}.${session.expiresAt}`;
    return { session, token: `${payload}.${this.#sign(payload)}` };
  }

  read(token: string | undefined): Session | null {
    const [id, expires, signature, ...rest] = token?.split('.') ?? [];
    if (!id || !expires || !signature || rest.length > 0) return null;
    const expected = Buffer.from(this.#sign(`${id}.${expires}`));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    const expiresAt = Number(expires);
    return expiresAt > this.#now() ? { id, expiresAt } : null;
  }

  /** One-way, so a network address is never written to the store or a log. */
  fingerprint(value: string): string {
    return createHmac('sha256', this.#secret).update(`client:${value}`).digest('base64url').slice(0, 22);
  }
}
