import 'server-only';
import { wardrobe } from '@/content';
import { parseEnv, type Env } from './env';
import { CatalogGarmentImages } from './garment-images';
import { consoleLogger } from './log';
import { ClothsyProvider } from './providers/clothsy';
import { SimulatedProvider } from './providers/simulated';
import type { TryOnProvider } from './providers/types';
import { Quota } from './quota';
import { Sessions } from './session';
import { MemoryStore } from './store/memory';
import { RedisStore } from './store/redis';
import { TryOnService } from './try-on-service';

/** The one place that decides which implementation is used. */
function build() {
  const env = parseEnv(process.env);
  const log = consoleLogger;
  const store =
    env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
      ? new RedisStore(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN)
      : new MemoryStore();
  const provider = chooseProvider(env);
  if (provider?.mode === 'live' && store instanceof MemoryStore && process.env['VERCEL']) {
    log.warn('Live try-on is using in-memory storage. Set UPSTASH_REDIS_REST_URL, or results may go missing between instances.');
  }
  const quota = new Quota(store, {
    sessionDaily: env.TRYON_SESSION_DAILY_LIMIT,
    clientDaily: env.TRYON_CLIENT_DAILY_LIMIT,
    globalDaily: env.TRYON_GLOBAL_DAILY_LIMIT,
    globalMinute: env.TRYON_GLOBAL_MINUTE_LIMIT,
  });
  return {
    env,
    log,
    store,
    sessions: new Sessions(env.SESSION_SECRET),
    tryOns: new TryOnService({ catalog: wardrobe, store, quota, provider, log, garments: new CatalogGarmentImages(wardrobe) }),
  };
}

function chooseProvider(env: Env): TryOnProvider | null {
  if (env.PHOTO_PROVIDER === 'simulated') return new SimulatedProvider();
  return env.CLOTHSY_API_KEY ? new ClothsyProvider({ apiKey: env.CLOTHSY_API_KEY, baseUrl: env.CLOTHSY_BASE_URL }) : null;
}

type Container = ReturnType<typeof build>;

// Route bundles can each load this module, and dev reloads it. One container
// per process keeps in-memory jobs visible to all of them.
const holder = globalThis as typeof globalThis & { __rackfit?: Container };

export function getContainer(): Container {
  return (holder.__rackfit ??= build());
}
