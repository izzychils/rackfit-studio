import { approach } from '@/lib/math';

/** Blend shape values by name. */
export type Influences = Readonly<Record<string, number>>;

/** Eases blend shapes towards their goal. Returns true while still moving. */
export function easeInfluences(current: Record<string, number>, goal: Influences, still: boolean, dt: number): boolean {
  let moving = false;
  for (const [name, value] of Object.entries(goal)) {
    const before = current[name] ?? value;
    const next = approach(before, value, still ? 1000 : 10, dt);
    if (next !== before) moving = true;
    current[name] = next;
  }
  return moving;
}
