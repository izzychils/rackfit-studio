/**
 * Simple checks on a tiny greyscale copy of the camera picture. They look at
 * light and movement only. They do not detect or recognise anyone.
 */
export type FrameQuality = 'dark' | 'bright' | 'moving' | 'good';

const DARK = 58;
const BRIGHT = 214;
const MOVING = 9;

export function toGrey(rgba: Uint8ClampedArray): Uint8Array {
  const grey = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < grey.length; i++) grey[i] = rgba[i * 4]! * 0.299 + rgba[i * 4 + 1]! * 0.587 + rgba[i * 4 + 2]! * 0.114;
  return grey;
}

export function judgeFrame(frame: Uint8Array, previous: Uint8Array | null): FrameQuality {
  if (frame.length === 0) return 'dark';
  let light = 0;
  let change = 0;
  for (let i = 0; i < frame.length; i++) {
    light += frame[i]!;
    if (previous) change += Math.abs(frame[i]! - (previous[i] ?? 0));
  }
  light /= frame.length;
  if (light < DARK) return 'dark';
  if (light > BRIGHT) return 'bright';
  return previous && change / frame.length > MOVING ? 'moving' : 'good';
}

export const FRAME_ADVICE: Record<FrameQuality, string> = {
  dark: 'Find more light',
  bright: 'Too bright. Turn from the light',
  moving: 'Hold still',
  good: 'Looks good',
};
