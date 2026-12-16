import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const optional = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional();
const count = (fallback: number) => z.coerce.number().int().min(0).default(fallback);

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    CLOTHSY_API_KEY: optional,
    CLOTHSY_BASE_URL: z.url({ protocol: /^https$/ }).default('https://api.clothsyai.fabricvton.com/api/v1'),
    /** "simulated" never calls Clothsy and stamps every image. For local work and tests. */
    PHOTO_PROVIDER: z.enum(['clothsy', 'simulated']).default('clothsy'),
    SESSION_SECRET: optional,
    UPSTASH_REDIS_REST_URL: optional,
    UPSTASH_REDIS_REST_TOKEN: optional,
    /** Photo try-ons one browser may start per day. */
    TRYON_SESSION_DAILY_LIMIT: count(6),
    /** Photo try-ons one network address may start per day. */
    TRYON_CLIENT_DAILY_LIMIT: count(20),
    /** Photo try-ons the whole site may start per day. Protects the credit reserve. */
    TRYON_GLOBAL_DAILY_LIMIT: count(35),
    /** Clothsy allows 12 starts a minute per account. Stay under it. */
    TRYON_GLOBAL_MINUTE_LIMIT: count(8),
  })
  .superRefine((env, ctx) => {
    const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (env.SESSION_SECRET && env.SESSION_SECRET.length < 32) fail('SESSION_SECRET', 'must be at least 32 characters');
    if (!env.UPSTASH_REDIS_REST_URL !== !env.UPSTASH_REDIS_REST_TOKEN) {
      fail('UPSTASH_REDIS_REST_URL', 'set both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, or neither');
    }
  });

export type Env = Omit<z.infer<typeof schema>, 'SESSION_SECRET'> & { SESSION_SECRET: string };

export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    // Names and rules only. Values could be secrets.
    throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`);
  }
  const env = parsed.data;
  const willSpendCredits = env.PHOTO_PROVIDER === 'clothsy' && env.CLOTHSY_API_KEY !== undefined;
  if (env.NODE_ENV === 'production' && willSpendCredits && !env.SESSION_SECRET) {
    throw new Error('Invalid environment: SESSION_SECRET is required in production when CLOTHSY_API_KEY is set');
  }
  return { ...env, SESSION_SECRET: env.SESSION_SECRET ?? randomBytes(32).toString('hex') };
}
