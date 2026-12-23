import type { Side } from './artboard';

const NECK = { front: 8.5, back: 2 };

/**
 * The tee laid flat, drawn in centimetres from the same measurements as the 3D
 * one. The dashed box on top of it is the part that can be printed.
 */
export function Shirt({ color, side, className }: { color: string; side: Side; className: string }) {
  const dip = NECK[side] * 1.33;
  const neck = `M-8.6 0C-7 ${dip} 7 ${dip} 8.6 0`;
  return (
    <svg className={className} viewBox="-46 -3 92 78" aria-hidden focusable={false}>
      <path
        d={`${neck}L24 4.4 44 22 35 30 27 21.500 26.500 72H-26.500L-27 21.500 -35 30 -44 22 -24 4.400Z`}
        fill={color}
        stroke="rgb(24 20 31 / 0.28)"
        strokeWidth="0.2"
        strokeLinejoin="round"
      />
      <path
        d={`${neck}M24 4.400C25.500 10 26.500 16 27 21.500M-24 4.400C-25.500 10 -26.500 16 -27 21.500M-26.500 70H26.500`}
        fill="none"
        stroke="rgb(24 20 31 / 0.22)"
        strokeWidth="0.2"
      />
      <path
        d={`M-9.600 .3C-8 ${dip + 2.6} 8 ${dip + 2.6} 9.600 .3`}
        fill="none"
        stroke="rgb(24 20 31 / 0.22)"
        strokeWidth="0.2"
      />
    </svg>
  );
}
