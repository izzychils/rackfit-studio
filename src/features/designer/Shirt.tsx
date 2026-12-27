import type { Side } from './artboard';
import { shirtShape } from './shirt-shape';

/**
 * The tee laid flat, drawn in centimetres from the same measurements as the 3D
 * one. The dashed box on top of it is the part that can be printed.
 */
export function Shirt({ color, side, className }: { color: string; side: Side; className: string }) {
  const { body, seams, collar } = shirtShape(side);
  return (
    <svg className={className} viewBox="-46 -3 92 78" aria-hidden focusable={false}>
      <path d={body} fill={color} stroke="rgb(24 20 31 / 0.28)" strokeWidth="0.2" strokeLinejoin="round" />
      <path d={seams} fill="none" stroke="rgb(24 20 31 / 0.22)" strokeWidth="0.2" />
      <path d={collar} fill="none" stroke="rgb(24 20 31 / 0.22)" strokeWidth="0.2" />
    </svg>
  );
}
