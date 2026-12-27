import 'server-only';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { revalidateTag } from 'next/cache';
import { wardrobe } from '@/content';
import { getContainer } from '../container';
import { openEmbedded } from '../db/embedded';
import { migrate } from '../db/migrate';
import { openPostgres } from '../db/postgres';
import type { Database } from '../db/types';
import type { Logger } from '../log';
import { PaystackProvider } from '../payments/paystack';
import { PracticeProvider } from '../payments/practice';
import type { PaymentProvider } from '../payments/types';
import { LinkSigner } from './ids';
import { tidy } from './retention';
import { stockShop } from './seed';
import { VENDOR, type Shop } from './shop';

export const SHOP_TAG = 'shop';

/** Two processes writing to one folder would ruin it, so the first one to open it keeps it. */
function claimFolder(folder: string): boolean {
  const note = `${folder}.lock`;
  try {
    if (existsSync(note)) {
      const owner = Number(readFileSync(note, 'utf8'));
      if (owner !== process.pid) {
        try {
          process.kill(owner, 0);
          return false;
        } catch {
          // Whoever it was has stopped.
        }
      }
    }
    mkdirSync(dirname(folder), { recursive: true });
    writeFileSync(note, String(process.pid));
    process.once('exit', () => rmSync(note, { force: true }));
    return true;
  } catch {
    return false;
  }
}

async function openDatabase(log: Logger): Promise<Database> {
  const { env } = getContainer();
  if (env.DATABASE_URL) return openPostgres(env.DATABASE_URL);
  // A serverless host has no folder that lasts, so there it is memory only.
  if (process.env['VERCEL'] || env.SHOP_DATA_DIR === 'memory') return openEmbedded(null);
  const folder = resolve(env.SHOP_DATA_DIR);
  if (claimFolder(folder)) return openEmbedded(folder);
  log.warn('another server is using the shop folder, so this one keeps its shop in memory');
  return openEmbedded(null);
}

function choosePayments(db: Database, log: Logger): PaymentProvider | null {
  const { env } = getContainer();
  const secretKey = env.PAYSTACK_SECRET_KEY;
  if (!secretKey) return new PracticeProvider(db);
  if (secretKey.startsWith('sk_live_') && !env.PAYSTACK_ALLOW_LIVE) {
    log.error('a live Paystack key is set, but live payments are not switched on (PAYSTACK_ALLOW_LIVE)');
    return null;
  }
  if (process.env['VERCEL'] && db.keeps !== 'durable') {
    log.error('Paystack is connected but there is no DATABASE_URL. Orders would be forgotten, so paying is switched off.');
    return null;
  }
  return new PaystackProvider({ secretKey, baseUrl: env.PAYSTACK_BASE_URL });
}

async function open(): Promise<Shop> {
  const { env, log } = getContainer();
  const db = await openDatabase(log);
  await migrate(db);
  await stockShop(db, wardrobe);
  return {
    db,
    now: () => new Date(),
    log,
    // Links have to work on every instance, so they are tied to whichever secret all of them share.
    links: new LinkSigner(
      env.SECRET_IS_SET || !env.DATABASE_URL ? env.SESSION_SECRET : createHash('sha256').update(env.DATABASE_URL).digest('hex'),
    ),
    payments: choosePayments(db, log),
    vendorId: VENDOR,
    onCatalogueChange: () => {
      try {
        revalidateTag(SHOP_TAG, { expire: 0 });
      } catch {
        // Outside a request there is no page cache to clear. Pages catch up within a minute.
      }
    },
  };
}

const holder = globalThis as typeof globalThis & { __rackfitShop?: Promise<Shop> | undefined; __rackfitTidied?: number };
const DAY = 86_400_000;

/** One shop per process, opened the first time anybody needs it. A failed start is tried again next time. */
export async function getShop(): Promise<Shop> {
  const shop = await (holder.__rackfitShop ??= open().catch((error: unknown) => {
    holder.__rackfitShop = undefined;
    throw error;
  }));
  // There is no clock in the background, so the first visitor of the day brings the bin out.
  if (Date.now() - (holder.__rackfitTidied ?? 0) > DAY) {
    holder.__rackfitTidied = Date.now();
    await tidy(shop).catch((error: Error) => shop.log.warn('tidying up failed', { reason: error.message }));
  }
  return shop;
}

/** Building the site must not touch anybody's shop. */
export const isBuilding = (): boolean => process.env['NEXT_PHASE'] === 'phase-production-build';
