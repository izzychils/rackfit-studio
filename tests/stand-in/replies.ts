import { FAILURES } from '../../src/domain/try-on/failures.ts';
import type { FailureCode } from '../../src/domain/try-on/contract.ts';

const send = (status: number, message: string, data: unknown, ok: boolean) =>
  Response.json(
    { status: ok ? 'success' : 'failure', status_code: status, message, data },
    { status, headers: { 'cache-control': 'no-store' } },
  );

export const ok = (message: string, data: unknown = {}, status = 200) => send(status, message, data, true);
export const no = (status: number, message: string, data: unknown = {}) => send(status, message, data, false);

/** A refusal the shop has to act on, so it carries a code. */
export const refuse = (status: number, code: string, message: string, more: object = {}) =>
  no(status, message, { code, retryable: false, ...more });

export const invalid = (errors: Record<string, string>) =>
  no(422, 'Validation error.', {
    errors: Object.entries(errors).map(([field, message]) => ({ field, message: `Value error, ${message}` })),
  });

export const signInFirst = () => refuse(401, 'SIGN_IN_REQUIRED', 'Sign in to do that.');

const STATUS: Partial<Record<FailureCode, number>> = {
  CONSENT_REQUIRED: 403,
  PRODUCT_UNAVAILABLE: 409,
  SESSION_REQUIRED: 401,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  QUOTA_REACHED: 429,
};
/** A try-on failure, with the code and wording the try-on guide lists. */
export const failed = (code: FailureCode) =>
  refuse(STATUS[code] ?? 400, code, FAILURES[code].message, { retryable: FAILURES[code].retryable });

/** One page of a list, named the way the guides name it. */
export function paged<T>(message: string, name: string, items: readonly T[], query: URLSearchParams, more: object = {}) {
  const size = Math.min(100, Number(query.get('page_size') ?? 20));
  const page = Math.max(1, Number(query.get('page') ?? 1));
  return ok(message, {
    [name]: items.slice((page - 1) * size, page * size),
    pagination: { page, page_size: size, total: items.length, total_pages: Math.ceil(items.length / size) },
    ...more,
  });
}
