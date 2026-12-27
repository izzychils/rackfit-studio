import { z, type ZodType } from 'zod';

/**
 * Every RackFit API reply has this shape, whoever sends it:
 * { status: "success" | "failure", status_code, message, data }
 */
const envelopeSchema = z.object({
  status: z.enum(['success', 'failure']),
  message: z.string(),
  data: z.unknown(),
});

const failureDataSchema = z
  .object({
    code: z.string(),
    retryable: z.boolean(),
    retry_after_seconds: z.number(),
    errors: z.array(z.object({ field: z.string(), message: z.string() })),
    in_stock: z.number(),
  })
  .partial();

export interface FieldError {
  field: string;
  message: string;
}

/** Any call that did not end in data, whichever side it failed on. */
export class ApiFailure extends Error {
  /** The HTTP status, or 0 when nothing answered. */
  readonly status: number;
  readonly code: string | null;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | null;
  /** What was wrong with each field of a form. */
  readonly fields: readonly FieldError[];
  /** How many are left, when there were not enough. */
  readonly inStock: number | null;

  constructor(status: number, message: string, details: z.infer<typeof failureDataSchema> = {}) {
    super(message);
    this.name = 'ApiFailure';
    this.status = status;
    this.code = details.code ?? null;
    this.retryable = details.retryable ?? false;
    this.retryAfterSeconds = details.retry_after_seconds ?? null;
    this.fields = details.errors ?? [];
    this.inStock = details.in_stock ?? null;
  }
}

export const NO_ANSWER = 'The connection dropped. Check it and try again.';
const NOT_OURS = 'Something went wrong on our side. Try again in a moment.';
/** What the API's framework says about an address nobody has built. A missing order or product says more. */
const NO_SUCH_ADDRESS = 'Not Found';
export const NOT_OPEN = 'This part of the shop is not open yet. Everything else still works.';

/** Doing one of these twice leaves things as doing it once would. */
const REPEATABLE = ['GET', 'PUT', 'PATCH', 'DELETE'];
const REPEAT_AFTER_MS = 250;

async function send(url: string, init: RequestInit) {
  try {
    const response = await fetch(url, { cache: 'no-store', credentials: 'same-origin', ...init });
    return { response, envelope: envelopeSchema.safeParse(await response.json().catch(() => null)) };
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiFailure(0, NO_ANSWER, { retryable: true });
  }
}

/**
 * Sends one request and returns its `data`, checked against a schema.
 *
 * API servers close connections that have been quiet for a few seconds. When
 * this site's proxy picks up such a connection the request never arrives, and
 * the proxy answers with an error page of its own. So a request that can be
 * repeated is sent once more. Pass `repeatable` for a POST that is safe to repeat.
 */
export async function callApi<T>(
  url: string,
  init: RequestInit,
  schema: ZodType<T>,
  { repeatable = REPEATABLE.includes(init.method ?? 'GET') } = {},
): Promise<T> {
  let reply = await send(url, init);
  if (!reply.envelope.success && reply.response.status >= 500 && repeatable) {
    await new Promise((done) => setTimeout(done, REPEAT_AFTER_MS));
    reply = await send(url, init);
  }
  const { response, envelope } = reply;
  // A proxy error page, a gateway timeout, or a server that is not ours.
  if (!envelope.success) throw new ApiFailure(response.status, NOT_OURS, { retryable: true });
  const { status, message, data } = envelope.data;
  if (status === 'failure') {
    if (response.status === 404 && message === NO_SUCH_ADDRESS) throw new ApiFailure(404, NOT_OPEN, { code: 'NOT_OPEN' });
    throw new ApiFailure(response.status, message, failureDataSchema.safeParse(data).data ?? {});
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiFailure(response.status, NOT_OURS, { retryable: true });
  return parsed.data;
}

/** Something to say about any failure, whatever it was. */
export const messageOf = (error: unknown): string => (error instanceof ApiFailure ? error.message : NOT_OURS);

/** A new one for every press, and the same one for every retry of that press. */
export const newKey = (): string =>
  // randomUUID only exists on https, and phones are often tested over plain http.
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
