import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const optional = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional();
const flag = z
  .enum(['', '0', '1', 'false', 'true'])
  .optional()
  .transform((v) => (v === undefined || v === '' ? undefined : v === '1' || v === 'true'));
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
    /** Postgres for the shop. Without it the shop keeps its records in SHOP_DATA_DIR, or in memory on Vercel. */
    DATABASE_URL: optional,
    /** "memory" forgets everything when the server stops. */
    SHOP_DATA_DIR: z.string().trim().min(1).default('.data/shop'),
    PAYSTACK_SECRET_KEY: optional,
    PAYSTACK_BASE_URL: z.url({ protocol: /^https?$/ }).default('https://api.paystack.co'),
    /** A live key is refused until somebody says so here. */
    PAYSTACK_ALLOW_LIVE: flag,
    /** Whoever is signed in and knows this code can become the first owner. */
    ADMIN_SETUP_CODE: optional,
    /** Lets anybody look around the dashboard as made-up staff. On by itself only while there is no real database. */
    SHOP_DEMO_ADMIN: flag,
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
    if (env.PAYSTACK_SECRET_KEY && !/^sk_(test|live)_/.test(env.PAYSTACK_SECRET_KEY))
      fail('PAYSTACK_SECRET_KEY', 'must be a secret key, which starts with sk_test_ or sk_live_');
    if (env.ADMIN_SETUP_CODE && env.ADMIN_SETUP_CODE.length < 12) fail('ADMIN_SETUP_CODE', 'must be at least 12 characters');
    if (!env.UPSTASH_REDIS_REST_URL !== !env.UPSTASH_REDIS_REST_TOKEN) {
      fail('UPSTASH_REDIS_REST_URL', 'set both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, or neither');
    }
  });

export type Env = Omit<z.infer<typeof schema>, 'SESSION_SECRET'> & {
  SESSION_SECRET: string;
  /** False when the secret was made up for this process only. */
  SECRET_IS_SET: boolean;
};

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
  return {
    ...env,
    SESSION_SECRET: env.SESSION_SECRET ?? randomBytes(32).toString('hex'),
    SECRET_IS_SET: env.SESSION_SECRET !== undefined,
  };
}
