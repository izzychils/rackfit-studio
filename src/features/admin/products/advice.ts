import { FIT_POINT_INFO, FIT_POINTS } from '@/domain/measurements';
import type { Fields } from './product-fields';

export interface Check {
  done: boolean;
  text: string;
}

const list = (items: readonly string[]): string =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const filled = (text: string | undefined): boolean => (text ?? '').trim() !== '';

/** What fit advice for this piece rests on, as the form stands right now. Nothing here stops anybody from saving. */
export function adviceChecks({ category, sizes, bands, stretch, provenance }: Fields): Check[] {
  const measured: Check = {
    done: provenance === 'measured',
    text:
      provenance === 'measured'
        ? 'The numbers were measured on the finished piece.'
        : 'Measure a finished piece of each size, type the numbers in, and say so under “Where the numbers come from”.',
  };
  if (category === 'shoes') {
    const without = sizes.filter((s) => !filled(s.foot)).map((s) => s.label || 'a size without a name');
    return [
      measured,
      without.length === 0
        ? { done: true, text: 'Every size says which foot length it is made for.' }
        : { done: false, text: `Add the foot length for ${list(without)}. Take it from the maker’s own chart.` },
    ];
  }
  const important = FIT_POINTS.filter((p) => bands[p]?.critical);
  const holes = sizes.flatMap((s) => {
    const missing = important.filter((p) => !filled(s.garment[p]));
    return missing.length > 0
      ? [`${s.label || 'A size without a name'} has no ${list(missing.map((p) => FIT_POINT_INFO[p].label.toLowerCase()))}.`]
      : [];
  });
  return [
    measured,
    important.length === 0
      ? { done: false, text: 'Mark the points that decide whether it fits, under “How it should sit”.' }
      : holes.length > 0
        ? { done: false, text: `${holes.join(' ')} Those sizes get no advice.` }
        : {
            done: true,
            text: `Every size has the points that decide: ${list(important.map((p) => FIT_POINT_INFO[p].label.toLowerCase()))}.`,
          },
    stretch === ''
      ? { done: false, text: 'Say how much the cloth stretches. Until then the advice counts on no stretch.' }
      : { done: true, text: 'The stretch of the cloth is known.' },
  ];
}
