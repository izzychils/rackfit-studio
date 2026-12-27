import type { Side } from './artboard';

const NECK: Record<Side, number> = { front: 8.5, back: 2 };

/** The tee laid flat, in centimetres. 0,0 is the middle of the neck, level with the shoulder point. */
export function shirtShape(side: Side): { body: string; seams: string; collar: string } {
  const dip = NECK[side] * 1.33;
  const neck = `M-8.6 0C-7 ${dip} 7 ${dip} 8.6 0`;
  return {
    body: `${neck}L24 4.4 44 22 35 30 27 21.500 26.500 72H-26.500L-27 21.500 -35 30 -44 22 -24 4.400Z`,
    seams: `${neck}M24 4.400C25.500 10 26.500 16 27 21.500M-24 4.400C-25.500 10 -26.500 16 -27 21.500M-26.500 70H26.500`,
    collar: `M-9.600 .3C-8 ${dip + 2.6} 8 ${dip + 2.6} 9.600 .3`,
  };
}
