import { randomUUID } from 'node:crypto';
import type { FailureCode } from '../../src/domain/try-on/contract.ts';
import type { Admin, AdminProduct, Colourway, TryOnRecord } from '../../src/features/admin/service/api/schemas.ts';

/** Made up for these tests. The stand-in only ever listens on this computer. */
export const OWNER = { email: 'owner@rackfit.test', password: 'stand-in-owner' };
export const HELPER = { email: 'helper@rackfit.test', password: 'stand-in-helper' };
export const PICTURE = 'https://res.cloudinary.com/stand-in/image/upload/v1/rackfit/garments';

export interface Job {
  id: string;
  session: string;
  key: string;
  variant: string;
  photo: Uint8Array<ArrayBuffer>;
  createdAt: number;
}

export interface State {
  products: AdminProduct[];
  admins: (Admin & { password: string })[];
  jobs: Job[];
  log: TryOnRecord[];
  mode: 'live' | 'simulated' | 'off';
  remaining: number;
  credits: number;
  /** Answers the next start with this failure instead. */
  next: { code: FailureCode; retryAfter?: number } | null;
}

const admin = (first_name: string, login: typeof OWNER, is_super_admin: boolean) => ({
  id: randomUUID(),
  first_name,
  last_name: 'Tester',
  ...login,
  is_super_admin,
  is_active: true,
  last_login: null,
  created_at: new Date().toISOString(),
});

export function toColourway(product: string, c: Partial<Colourway> & { id: string; label: string }): Colourway {
  return {
    hex_code: null,
    available: true,
    garment_image_url: null,
    sort_order: 0,
    ...c,
    variant_id: `${product}.${c.id}`,
  };
}

export function toProduct(
  p: Partial<Omit<AdminProduct, 'colourways'>> & { id: string; name: string },
  colours: Colourway[] = [],
): AdminProduct {
  return withPhotoFlag({
    uuid: randomUUID(),
    description: null,
    category: null,
    price: null,
    currency: 'NGN',
    sizes: [],
    modes: ['rack', 'avatar', 'photo'],
    is_active: true,
    sort_order: 0,
    ...p,
    photo_try_on: false,
    colourways: colours,
  });
}

/** True once one colour in stock has a picture, as the API works it out. */
export const withPhotoFlag = (p: AdminProduct): AdminProduct => ({
  ...p,
  photo_try_on: p.is_active && p.modes.includes('photo') && p.colourways.some((c) => c.available && c.garment_image_url),
});

/** A week of try-ons, so the overview has something to draw. */
function sampleLog(): TryOnRecord[] {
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
    } satisfies TryOnRecord;
  });
}

export const freshState = (): State => ({
  products: [],
  admins: [admin('Olu', OWNER, true), admin('Hana', HELPER, false)],
  jobs: [],
  log: sampleLog(),
  mode: 'simulated',
  remaining: 4,
  credits: 48,
  next: null,
});
