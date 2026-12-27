import type { Glance, SizeGlance } from '@/domain/fit/glance';
import { formatLength as length, type Unit } from '@/domain/measurements';

/** The short answer on each size button. */
export const SHORT: Record<Glance, string> = {
  'too-small': 'Too small',
  snug: 'Snug',
  right: 'Just right',
  loose: 'Loose',
  oversized: 'Oversized',
};

const HEADLINE: Record<Glance, string> = {
  'too-small': 'is too small',
  snug: 'is snug',
  right: 'is just right',
  loose: 'is loose',
  oversized: 'is oversized',
};

export const headline = ({ label, glance }: SizeGlance): string => `${label} ${HEADLINE[glance]}`;

/** What that means once it is on. */
export function explain({ glance, roomCm }: SizeGlance, unit: Unit): string {
  const room = length(Math.abs(roomCm), unit);
  switch (glance) {
    case 'too-small':
      if (roomCm < 0) return `It is ${room} smaller than you, so it will not close.`;
      return roomCm === 0
        ? 'It leaves no room at all, so it will not close.'
        : `It leaves only ${room} of room, so you could hardly move.`;
    case 'snug':
      return `It leaves ${room} of room. It closes, but it sits tight.`;
    case 'right':
      return `It leaves ${room} of room, which is how this jacket is meant to sit.`;
    case 'loose':
      return `It leaves ${room} of room. Relaxed, with space for a hoodie underneath.`;
    case 'oversized':
      return `It leaves ${room} of room. Good if you want a big, slouchy shape.`;
  }
}
