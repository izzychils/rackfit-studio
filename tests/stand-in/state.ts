import { randomUUID } from 'node:crypto';
import { wardrobe } from '../../src/content/index.ts';
import { toApi } from '../../src/domain/catalog/feed.ts';
import type { Admin, Colour, Design, Job, Listed, Order, Shopper, TryOnRow } from './types.ts';

/** Made up for these tests. The stand-in only ever listens on this computer. */
export const OWNER = { email: 'owner@rackfit.test', password: 'stand-in-owner' };
export const HELPER = { email: 'helper@rackfit.test', password: 'stand-in-helper' };
export const CLOUD = 'https://res.cloudinary.com/stand-in/image/upload/v1/rackfit';

export const now = () => new Date().toISOString();

const admin = (first_name: string, login: typeof OWNER, is_super_admin: boolean): Admin => ({
  id: randomUUID(),
  first_name,
  last_name: 'Tester',
  ...login,
  is_super_admin,
  is_active: true,
  last_login: null,
  created_at: now(),
});

export const toColour = (product: string, c: Omit<Colour, 'uuid' | 'variantId'>): Colour => ({
  ...c,
  available: c.available ?? true,
  // On exactly when there is a garment picture.
  photo: c.garmentImageUrl !== null,
  uuid: randomUUID(),
  variantId: `${product}.${c.id}`,
});

/** Enough of everything that tests beside each other never run out. */
const PLENTY = 400;
export const emptyStock = (p: Pick<Listed, 'colorways' | 'sizes'>, left = 0) =>
  Object.fromEntries(p.colorways.map((c) => [c.id, Object.fromEntries(p.sizes.map((s) => [s.id, left]))]));

function studioPieces(): Listed[] {
  return wardrobe.products.map((piece, sortOrder) => {
    const { colorways, ...rest } = toApi(piece);
    const photo = piece.modes.includes('photo');
    return {
      ...rest,
      // Set by the shop, so not a sample any more.
      price: { ...piece.price, currency: 'NGN', placeholder: false },
      uuid: randomUUID(),
      isActive: true,
      sortOrder,
      colorways: colorways.map((c, i) =>
        toColour(piece.id, {
          ...c,
          sortOrder: i,
          garmentImageUrl: photo ? `${CLOUD}/garments/${piece.id}.${c.id}.png` : null,
        }),
      ),
    };
  });
}

/** A week of try-ons, so the statistics have something to draw. */
function sampleLog(): TryOnRow[] {
  const codes = ['GENERATION_FAILED', 'TIMED_OUT', 'GARMENT_REJECTED', 'GENERATION_FAILED'];
  return Array.from({ length: 64 }, (_, i) => {
    const started = Date.now() - i * 2.45 * 3_600_000 - (i % 5) * 900_000;
    const bad = i % 7 === 3;
    const seconds = 24 + ((i * 13) % 31);
    return {
      id: randomUUID(),
      variant_id: ['halo-bomber.lilac', 'drift-jean.rinse', 'field-overshirt.moss'][i % 3]!,
      title: ['Halo Bomber, Lilac', 'Drift Jean, Rinse', 'Field Overshirt, Moss'][i % 3]!,
      status: bad ? 'failed' : i * 2.45 > 23 ? 'expired' : 'ready',
      failure_code: bad ? codes[Math.floor(i / 7) % codes.length]! : null,
      simulated: false,
      refunded: bad,
      created_at: new Date(started).toISOString(),
      finished_at: new Date(started + seconds * 1000).toISOString(),
      duration_seconds: seconds,
    };
  });
}

const products = studioPieces();
const stock = Object.fromEntries(products.map((p) => [p.id, emptyStock(p, PLENTY)]));
// One piece is running out, and is gone in its first size.
const [few, gone] = [stock['summit-puffer']!, 0];
for (const sizes of Object.values(few)) for (const [i, size] of Object.keys(sizes).entries()) sizes[size] = i === 0 ? gone : 3;

/** Everything the stand-in knows. It is forgotten when it stops. */
export const state = {
  products,
  stock,
  shoppers: [] as Shopper[],
  orders: [] as Order[],
  designs: [] as Design[],
  jobs: [] as Job[],
  log: sampleLog(),
  admins: [admin('Olu', OWNER, true), admin('Hana', HELPER, false)],
  settings: { delivery_fee: 2500 as number | null, designs_need_approval: false, design_report_limit: 3, updated_at: now() },
  /** Pictures of designs, which the real API keeps on Cloudinary. */
  files: new Map<string, Uint8Array<ArrayBuffer>>(),
};

export const productOf = (id: string) => state.products.find((p) => p.id === id || p.uuid === id);
export const leftOf = (product: string, colour: string, size: string) => state.stock[product]?.[colour]?.[size] ?? 0;
export const shopperOf = (id: string) => state.shoppers.find((s) => s.id === id);
