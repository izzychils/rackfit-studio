import { useEffect } from 'react';
import { create } from 'zustand';
import type { SelectionIds } from '@/domain/catalog/catalog';
import { outfitReplySchema, savedOutfitSchema } from '@/domain/shop/contract';
import { useAuth } from '@/features/auth/store';
import { callShop } from '@/features/cart/api';
import { ApiFailure } from '@/lib/api';
import { storedValue } from '@/lib/storage';
import { NOTHING_SAVED, savedSchema, toBody, toSaved, toWorn, type Saved } from './saved';
import { useStudio, wornNow } from './store';

const local = storedValue<Saved>('rackfit.outfit', savedSchema, NOTHING_SAVED);
const QUIET_MS = 900;

/** The last piece tried, so the way back to the outfit can be offered on the rack. */
export const useLastTried = create<{ last: SelectionIds | null }>()(() => ({ last: null }));

/** Puts the saved outfit back on. Called before the address bar is read, so a link still wins. */
export function restoreOutfit(): void {
  const saved = local.read();
  const body = toBody(saved.body);
  useStudio.getState().hydrate({
    worn: toWorn(saved.slots),
    styled: saved.styled,
    follow: saved.follow,
    unit: saved.unit,
    ...(body && { profile: body, bodyChosen: true }),
  });
  useLastTried.setState({ last: saved.last });
}

const api = {
  read: () => callShop('/outfit', outfitReplySchema),
  save: ({ slots, body, revision }: Saved) =>
    callShop('/outfit', savedOutfitSchema.extend({ revision: outfitReplySchema.unwrap().shape.revision }), {
      method: 'PUT',
      body: { slots, body: (body ?? null) as Record<string, unknown> | null, revision },
    }),
};

/**
 * Keeps one outfit in this browser and, once signed in, on the server. This tab
 * is where the shopper is working, so its change always wins, but only on top
 * of the newest copy: an answer to an older save can never undo a newer one.
 */
function startSaving(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sending = false;
  let member = false;
  let stopped = false;

  const push = async () => {
    if (sending || !member || stopped) return;
    const sent = local.read();
    if (!sent.dirty) return;
    sending = true;
    try {
      const { revision } = await api.save(sent).catch((error: unknown) => {
        const newer =
          error instanceof ApiFailure && error.code === 'OUTFIT_CHANGED'
            ? outfitReplySchema.safeParse(error.detail.outfit)
            : null;
        if (!newer?.success) throw error;
        return api.save({ ...sent, revision: newer.data?.revision ?? 0 });
      });
      const now = local.read();
      const same = JSON.stringify([now.slots, now.body]) === JSON.stringify([sent.slots, sent.body]);
      local.write({ ...now, revision, dirty: !same });
      sending = false;
      if (!same) void push();
    } catch {
      // It is safe in this browser, and the next change tries again.
      sending = false;
    }
  };

  const save = () => {
    const s = useStudio.getState();
    if (!s.ready) return;
    const before = local.read();
    const last = s.stage === 'fitting' && s.selection ? s.selection : useLastTried.getState().last;
    useLastTried.setState({ last });
    const next = toSaved(s, wornNow(s), last);
    const changed = JSON.stringify([next.slots, next.body]) !== JSON.stringify([before.slots, before.body]);
    local.write({ ...next, revision: before.revision, dirty: before.dirty || changed });
    clearTimeout(timer);
    timer = setTimeout(() => void push(), QUIET_MS);
  };

  /** On signing in: what was made here goes up, or what was saved elsewhere comes down. */
  const join = async () => {
    try {
      const remote = await api.read();
      if (stopped) return;
      const mine = local.read();
      const empty = Object.keys(mine.slots).length === 0 && !mine.body;
      if (remote && (!mine.dirty || empty)) {
        if (remote.revision === mine.revision) return;
        const body = toBody(remote.body);
        const { stage, selection } = useStudio.getState();
        // The piece on screen stays. The rest of the outfit arrives around it.
        useStudio.setState({ worn: toWorn(remote.slots), ...(body && { profile: body, bodyChosen: true }) });
        local.write({ ...mine, slots: remote.slots, body: remote.body, revision: remote.revision, dirty: false });
        if (stage === 'fitting' && selection) save();
        return;
      }
      local.write({ ...mine, revision: remote?.revision ?? 0, dirty: !empty });
      await push();
    } catch {
      // Signed out meanwhile, or offline. The browser's own copy carries on.
    }
  };

  const follow = (account: ReturnType<typeof useAuth.getState>['account']) => {
    const now = Boolean(account && !account.guest);
    if (now === member) return;
    member = now;
    if (member) void join();
  };
  follow(useAuth.getState().account);
  const stops = [useAuth.subscribe((s) => follow(s.account)), useStudio.subscribe(save)];
  void useAuth.getState().load();
  return () => {
    stopped = true;
    clearTimeout(timer);
    for (const stop of stops) stop();
  };
}

export const useSavedOutfit = (): void => useEffect(startSaving, []);
