import type { Influences } from '@/three/figure/influences';
import type { Attachment, Point, Stance } from '@/three/garment/attachments';
import type { Light } from '@/three/materials/slots';
import type { Under } from '@/three/shaders/layer';
import type { CameraPose } from '@/three/scene/framing';

/**
 * What a picture is made of. All of it is plain data, so it can be handed to a
 * worker, and none of it needs a graphics card.
 */

/** How one part of a model takes the light. */
export interface Coat {
  color: Light;
  roughness: number;
  /** Soft glow at grazing angles, from fibres standing off the surface. */
  sheen: number;
  metal: boolean;
}

/** One file, and how it is dressed, shaped and placed. */
export interface Model {
  path: string;
  /** By the name of the part. A part without one is left out. */
  coats: Readonly<Record<string, Coat>>;
  shapes: Influences;
  /** Where it stands in its figure, in metres. */
  at: { position: Point; scale: Point; yaw: number };
  /** For a piece that is held: the point of another file it is held at. */
  held?: { path: string; attachment: Attachment; stance: Stance };
  under?: Under;
  /** Only for the mannequin: its fitted base layer, and what clothes hide of it. */
  skin?: { layer: Light; covered: readonly [from: number, to: number] | null; shod: number };
  /** The name of the artwork on it. */
  print?: string;
}

/** One figure, or one piece on its own, in its own part of the picture. */
export interface Scene {
  models: readonly Model[];
  /** Its share of the picture, in pixels. */
  view: { x: number; y: number; width: number; height: number };
  camera: CameraPose;
  /** Radians the camera looks down. */
  tilt: number;
  /** Radians the whole scene is turned. */
  yaw: number;
  /** Paints a soft shadow under the feet. */
  grounded: boolean;
}

export interface Picture {
  width: number;
  height: number;
  scenes: readonly Scene[];
}

/** Artwork as it is printed, drawn ahead of time by the page. */
export interface Artwork {
  name: string;
  /** Left, bottom, width and height of the printed area, in metres. */
  area: readonly [left: number, bottom: number, width: number, height: number];
  front: ArtworkSide | null;
  back: ArtworkSide | null;
}
export interface ArtworkSide {
  width: number;
  height: number;
  pixels: Uint8ClampedArray<ArrayBuffer>;
}

/** The camera every view shares, in degrees from top to bottom. */
export const FIELD_OF_VIEW = 24;
