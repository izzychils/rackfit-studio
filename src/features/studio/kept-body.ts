import { z } from 'zod';
import { create } from 'zustand';
import { defaultProfile, MORPHS, PRESET_IDS, profileInfluences, SKIN_TONES, type AvatarProfile } from '@/domain/avatar/profile';
import { UNITS, type Unit } from '@/domain/measurements';
import { messageOf } from '@/lib/api';
import { nothing, shop } from '@/lib/shop-api';

/**
 * The measurements an account keeps. They go up only when somebody presses save,
 * and come down when they sign in. The account has no room for height and inside
 * leg, so those two stay in this browser.
 */

const cm = z.number().min(10).max(260);
const wireSchema = z.object({
  preset: z.enum(PRESET_IDS),
  chest: cm,
  waist: cm,
  hip: cm,
  shoulder: cm,
  /** Only these may be called the shopper's own size. */
  measured: z.array(z.string()).nullish(),
  unit: z.enum(UNITS).nullish(),
  skin_tone: z.string().nullish(),
});
export interface KeptBody {
  profile: AvatarProfile;
  unit: Unit;
}

export function fromWire(wire: z.output<typeof wireSchema>): KeptBody {
  const tone = SKIN_TONES.find((t) => t.id === wire.skin_tone)?.id;
  const { chest, waist, hip, shoulder } = wire;
  return {
    unit: wire.unit ?? 'cm',
    profile: {
      ...defaultProfile(wire.preset, tone),
      dimensions: { chest, waist, hip, shoulder },
      measured: MORPHS.filter((m) => wire.measured?.includes(m)),
    },
  };
}

export function toWire(profile: AvatarProfile, unit: Unit) {
  const { chest, waist, hip } = profileInfluences(profile);
  return {
    preset: profile.presetId,
    volume: Math.round(((chest + waist + hip) / 3) * 1000) / 10,
    ...profile.dimensions,
    measured: MORPHS.filter((m) => profile.measured.includes(m)),
    unit,
    skin_tone: profile.skinToneId,
  };
}

const replySchema = z
  .object({ measurements: wireSchema.nullable() })
  .transform((r) => r.measurements && fromWire(r.measurements));
const PATH = '/me/measurements';

interface KeptState {
  /** Undefined until the account has answered. */
  kept: KeptBody | null | undefined;
  busy: boolean;
  problem: string | null;
  load: () => Promise<KeptBody | null>;
  save: (profile: AvatarProfile, unit: Unit) => Promise<void>;
  remove: () => Promise<void>;
  forget: () => void;
}

export const useKeptBody = create<KeptState>()((set) => {
  const change = async (work: () => Promise<KeptBody | null>) => {
    set({ busy: true, problem: null });
    try {
      set({ kept: await work() });
    } catch (error) {
      set({ problem: messageOf(error) });
    } finally {
      set({ busy: false });
    }
  };
  return {
    kept: undefined,
    busy: false,
    problem: null,
    load: async () => {
      const kept = await shop(PATH, replySchema);
      set({ kept });
      return kept;
    },
    save: (profile, unit) =>
      change(async () => {
        await shop(PATH, nothing, { method: 'PUT', body: toWire(profile, unit) });
        return { profile, unit };
      }),
    remove: () =>
      change(async () => {
        await shop(PATH, nothing, { method: 'DELETE' });
        return null;
      }),
    forget: () => set({ kept: undefined, problem: null }),
  };
});

/** Whether the account has these numbers already. Height and inside leg are not among them. */
export const isKept = (kept: KeptBody | null | undefined, profile: AvatarProfile, unit: Unit): boolean =>
  Boolean(kept) && JSON.stringify(toWire(kept!.profile, kept!.unit)) === JSON.stringify(toWire(profile, unit));
