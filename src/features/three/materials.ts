import { Color, DoubleSide, MeshStandardMaterial, Vector2, type WebGLProgramParametersWithUniforms } from 'three';
import type { Colorway, Finish } from '@/domain/catalog/schema';
import { surface, type Surface } from './fabrics';

/** Mesh names written by tools/assets. Each one is a material slot. */
export type Slot = 'shell' | 'rib' | 'cuff' | 'trim' | 'metal' | 'cord' | 'lining' | 'sole' | 'rubber';

const mix = (hex: string, towards: string, amount: number) => new Color(hex).lerp(new Color(towards), amount);

/** What a colourway means for each slot. */
function slotColor(slot: Slot, colorway: Colorway): Color {
  switch (slot) {
    case 'shell':
      return new Color(colorway.hex);
    case 'rib':
    case 'cuff':
    case 'trim':
      return new Color(colorway.trimHex);
    case 'metal':
      return new Color('#92939c');
    case 'cord':
      return mix(colorway.hex, '#ffffff', 0.72);
    case 'lining':
      return mix(colorway.trimHex, '#2a2530', 0.35);
    case 'sole':
      return new Color('#f1ede4');
    case 'rubber':
      return mix(colorway.trimHex, '#c9b48f', 0.4);
  }
}

function slotSurface(slot: Slot, finish: Finish): Surface {
  switch (slot) {
    case 'shell':
      return finish;
    case 'rib':
    case 'cuff':
      return finish === 'knit' ? 'knit' : 'rib';
    case 'trim':
      return finish === 'suede' || finish === 'canvas' ? 'suede' : 'webbing';
    case 'cord':
      return 'webbing';
    case 'lining':
      return 'jersey';
    default:
      return 'smooth';
  }
}

/** Shared by every material on one garment, so the colour line crosses them together. */
export interface Wipe {
  /** 0 shows the old colour, 1 the new one. */
  progress: { value: number };
  /** Height range the wipe travels through, in the mesh's own units. */
  range: { value: Vector2 };
  /** Metres per mesh unit. Files store positions scaled to fit 14 bits. */
  unit: { value: number };
  time: { value: number };
}

export const createWipe = (): Wipe => ({
  progress: { value: 1 },
  range: { value: new Vector2(-1, 0) },
  unit: { value: 1 },
  time: { value: 0 },
});

/** A cloth material that can pour from one colour into the next. */
export class ClothMaterial extends MeshStandardMaterial {
  readonly slot: Slot;
  readonly #previous = { value: new Color() };
  readonly #wipe: Wipe;

  constructor(slot: Slot, finish: Finish, colorway: Colorway, wipe: Wipe) {
    const s = surface(slotSurface(slot, finish));
    super({
      name: slot,
      color: slotColor(slot, colorway),
      normalMap: s.normalMap,
      normalScale: new Vector2(0.7, 0.7),
      roughness: slot === 'metal' ? 0.34 : s.roughness,
      metalness: slot === 'metal' ? 0.85 : 0,
      vertexColors: true,
      side: DoubleSide,
      envMapIntensity: slot === 'metal' ? 1.2 : 0.8 + s.sheen,
    });
    this.slot = slot;
    this.#wipe = wipe;
    this.#previous.value.copy(this.color);
  }

  /** Starts from whatever is on screen, so quick taps never flash an old colour. */
  setColorway(colorway: Colorway): void {
    this.#previous.value.copy(this.color);
    this.color.copy(slotColor(this.slot, colorway));
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    Object.assign(shader.uniforms, {
      uPrevious: this.#previous,
      uWipe: this.#wipe.progress,
      uWipeRange: this.#wipe.range,
      uWipeUnit: this.#wipe.unit,
      uWipeTime: this.#wipe.time,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLocal;
        uniform vec3 uPrevious;
        uniform float uWipe;
        uniform vec2 uWipeRange;
        uniform float uWipeUnit;
        uniform float uWipeTime;`,
      )
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        `float across = vLocal.x * uWipeUnit;
        float level = mix(uWipeRange.y * uWipeUnit + 0.05, uWipeRange.x * uWipeUnit - 0.05, uWipe);
        level += sin(across * 13.0 + uWipeTime * 5.0) * 0.016 + sin(across * 29.0 - uWipeTime * 7.0) * 0.006;
        float covered = uWipe >= 1.0 ? 1.0 : smoothstep(-0.002, 0.002, vLocal.y * uWipeUnit - level);
        vec3 poured = mix(uPrevious, diffuse, covered);
        vec4 diffuseColor = vec4( poured, opacity );`,
      );
  }

  override customProgramCacheKey(): string {
    return 'cloth';
  }
}

/** How far, in metres, skin loses depth ties against cloth. */
const BODY_DEPTH_BIAS = 0.011;

/** The mannequin. Vertex red marks where its fitted base layer is. */
export function createBodyMaterial(skinHex: string): MeshStandardMaterial {
  const layer = { value: new Color('#8d8794') };
  const material = new MeshStandardMaterial({ name: 'body', color: skinHex, roughness: 0.62, envMapIntensity: 0.8 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uLayer'] = layer;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 color;\nvarying float vLayer;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = color.r;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        // Only depth moves back, never the silhouette, so a sleeve that rests
        // on the arm is drawn over it instead of flickering through it.
        vec4 behind = projectionMatrix * (mvPosition - vec4(0.0, 0.0, ${BODY_DEPTH_BIAS}, 0.0));
        gl_Position.z = behind.z / behind.w * gl_Position.w;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLayer;\nuniform vec3 uLayer;')
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        'vec4 diffuseColor = vec4( mix(diffuse, uLayer, smoothstep(0.48, 0.52, vLayer)), opacity );',
      );
  };
  material.customProgramCacheKey = () => 'body';
  return material;
}
