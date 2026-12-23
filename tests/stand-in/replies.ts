import { FAILURES } from '../../src/domain/try-on/failures.ts';
import type { FailureCode } from '../../src/domain/try-on/contract.ts';

const send = (status: number, message: string, data: unknown, ok: boolean, headers: HeadersInit = {}) =>
  Response.json({ status: ok ? 'success' : 'failure', status_code: status, message, data }, { status, headers });

export const ok = (message: string, data: unknown, status = 200, headers?: HeadersInit) =>
  send(status, message, data, true, headers);
export const no = (status: number, message: string, data: unknown = {}) => send(status, message, data, false);

export const invalid = (errors: Record<string, string>) =>
  no(422, 'Validation error.', {
    errors: Object.entries(errors).map(([field, message]) => ({ field, message: `Value error, ${message}` })),
  });

/** A try-on failure, with the code and wording the shop's guide lists. */
export function failed(code: FailureCode, retryAfter?: number) {
  const { status, message, retryable } = FAILURES[code];
  return no(status, message, { code, retryable, ...(retryAfter && { retry_after_seconds: retryAfter }) });
}
