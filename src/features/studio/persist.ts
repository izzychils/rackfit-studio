import { useEffect } from 'react';
import { create } from 'zustand';
import { LOOKS } from '@/content/outfits';
import type { SelectionIds } from '@/domain/catalog/catalog';
import { PLACES } from '@/domain/catalog/kinds';
import type { Worn } from '@/domain/styling/outfit';
import { useAuth, visitId, whenAccountChanges } from '@/features/auth/store';
import { storedValue } from '@/lib/storage';
import { useKeptBody } from './kept-body';
import { isLook } from './look';
import { NOTHING_SAVED, savedSchema, toBody, toSaved, toWorn, type Saved } from './saved';
import { useStudio, wornNow } from './store';

const local = storedValue<Saved>('rackfit.outfit', savedSchema, NOTHING_SAVED);

/** The last piece tried, so the way back to the outfit can be offered on the rack. */
export const useLastTried = create<{ last: SelectionIds | null }>()(() => ({ last: null }));

/** Puts the saved outfit back on. Called before the address bar is read, so a link still wins. */
export function restoreOutfit(): void {
  const saved = local.read();
  const body = toBody(saved.body);
  useStudio.getState().hydrate({
    worn: toWorn(saved.slots),
    own: saved.own && toWorn(saved.own),
    styled: saved.styled,
    follow: saved.follow,
    unit: saved.unit,
    ...(body && { profile: body, bodyChosen: true }),
  });
  useLastTried.setState({ last: saved.last });
}

/**
 * The outfit somebody put together themselves, which a look would take the
 * place of. Null when there is nothing to ask about.
 */
export function ownOutfit(): Worn | null {
  const worn = toWorn(local.read().slots);
  return PLACES.some((p) => worn[p]) && !LOOKS.some((look) => isLook(worn, look)) ? worn : null;
}

/** Keeps the outfit and the body in this browser. */
function save(): void {
  const s = useStudio.getState();
  if (!s.ready) return;
  const last = s.stage === 'fitting' && s.selection ? s.selection : useLastTried.getState().last;
  useLastTried.setState({ last });
  local.write({ ...toSaved(s, wornNow(s), last), bodyFrom: local.read().bodyFrom });
}

/** Signing in brings the account's measurements into the fitting room, once. After that this browser leads. */
async function takeBody(): Promise<void> {
  try {
    const kept = await useKeptBody.getState().load();
    const visit = visitId();
    if (!visit || local.read().bodyFrom === visit) return;
    local.write({ ...local.read(), bodyFrom: visit });
    if (kept) {
      const { profile } = useStudio.getState();
      useStudio.getState().setUnit(kept.unit);
      // The account knows nothing about height and inside leg, so what was set here stays.
      const lengths =
        profile.presetId === kept.profile.presetId ? { heightCm: profile.heightCm, inseamCm: profile.inseamCm } : {};
      useStudio.getState().wearBody({ ...kept.profile, ...lengths });
    }
  } catch {
    // The fitting room works with whatever body is on. The account page says what went wrong.
  }
}

function startSaving(): () => void {
  const stops = [useStudio.subscribe(save), whenAccountChanges((id) => (id ? void takeBody() : useKeptBody.getState().forget()))];
  // What a link has just put on counts as well.
  save();
  void useAuth.getState().load();
  return () => stops.forEach((stop) => stop());
}

export const useSavedOutfit = (): void => useEffect(startSaving, []);
