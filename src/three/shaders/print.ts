import type { Vector4 } from 'three';
import { type Texture } from 'three';

/** Artwork laid onto the front or back of a garment, as a screen print would be. */
export interface Print {
  front: { value: Texture | null };
  back: { value: Texture | null };
  /** Left, bottom, width and height of the printed area, in metres. */
  area: { value: Vector4 };
}

export const createPrint = (area: Vector4): Print => ({ front: { value: null }, back: { value: null }, area: { value: area } });

export const printUniforms = (p: Print) => ({ uPrintFront: p.front, uPrintBack: p.back, uPrintArea: p.area });

export const printPars = /* glsl */ `
uniform sampler2D uPrintFront;
uniform sampler2D uPrintBack;
uniform vec4 uPrintArea;

vec3 printed(vec3 cloth, vec3 p, float facing) {
  vec2 at = (p.xy - uPrintArea.xy) / uPrintArea.zw;
  if (at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0) return cloth;
  vec4 ink = facing > 0.0 ? texture2D(uPrintFront, at) : texture2D(uPrintBack, vec2(1.0 - at.x, at.y));
  // Ink fades out where the cloth turns away, so it never smears down a side seam.
  return mix(cloth, ink.rgb / max(ink.a, 0.001), ink.a * smoothstep(0.12, 0.3, abs(facing)));
}
`;
