import { Color, DoubleSide, MeshDepthMaterial, MeshPhysicalMaterial, RGBADepthPacking, ShaderChunk, Vector2 } from 'three';
import type { WebGLProgramParametersWithUniforms } from 'three';
import type { Colorway, Finish } from '@/domain/catalog/schema';
import { crumpleMap, surfaceLook, type SurfaceLook } from '../fabrics/textures';
import { breezeDepth, breezeNormal, breezePars, breezePosition, breezeUniforms, type Breeze } from '../shaders/breeze';
import {
  layerDepth,
  layerDiscard,
  layerPars,
  layerPosition,
  layerShadow,
  layerShadowDiscard,
  layerUniforms,
  type Layer,
} from '../shaders/layer';
import { printPars, printUniforms, type Print } from '../shaders/print';
import { wipePars, wipeUniforms, type Wipe } from '../shaders/wipe';
import { SLOT_POLISH, slotLight, slotSurface, type Slot } from './slots';

const slotColor = (slot: Slot, colorway: Colorway, finish: Finish) => new Color().setRGB(...slotLight(slot, colorway, finish));

const after = (chunk: string, code: string) => [`#include <${chunk}>`, `#include <${chunk}>\n${code}`] as const;

/** Everything a garment's materials have in common. */
export interface GarmentEffects {
  wipe: Wipe;
  breeze: Breeze;
  layer: Layer;
  print?: Print;
}

/**
 * Physically based cloth. On top of three.js's own lighting it adds the weave's
 * colour, fine creases, baked ambient light, wind, and a colour that can pour
 * from one shade into the next.
 */
export class ClothMaterial extends MeshPhysicalMaterial {
  readonly slot: Slot;
  readonly #finish: Finish;
  readonly #look: SurfaceLook;
  readonly #previous = { value: new Color() };
  readonly #effects: GarmentEffects;

  constructor(slot: Slot, finish: Finish, colorway: Colorway, effects: GarmentEffects) {
    const look = surfaceLook(slotSurface(slot, finish));
    const polish = SLOT_POLISH[slot] ?? {};
    const color = slotColor(slot, colorway, finish);
    super({
      name: slot,
      color,
      normalMap: look.map,
      normalScale: new Vector2(0.75, 0.75),
      roughness: polish.roughness ?? look.roughness,
      metalness: polish.metalness ?? 0,
      clearcoat: polish.clearcoat ?? look.coat ?? 0,
      clearcoatRoughness: 0.35,
      envMapIntensity: polish.shine ?? 1,
      vertexColors: true,
      side: DoubleSide,
    });
    this.slot = slot;
    this.#finish = finish;
    this.#look = look;
    this.#effects = effects;
    this.#previous.value.copy(color);
  }

  /** Starts from whatever is on screen, so quick taps never flash an old colour. */
  setColorway(colorway: Colorway): void {
    this.#previous.value.copy(this.color);
    this.color.copy(slotColor(this.slot, colorway, this.#finish));
  }

  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    const { breeze, wipe, print, layer } = this.#effects;
    const prints = print && this.slot === 'shell';
    Object.assign(
      shader.uniforms,
      breezeUniforms(breeze),
      wipeUniforms(wipe, this.#previous),
      {
        ...layerUniforms(layer),
        uCrumple: { value: crumpleMap() },
        uLook: { value: [this.#look.tile, this.#look.tint, this.#look.crumple, this.#look.sheen] },
      },
      prints && printUniforms(print),
    );
    shader.vertexShader = shader.vertexShader
      .replace(...after('common', `${breezePars}\n${layerPars}\nvarying vec3 vGarment;\nvarying float vFacing;`))
      .replace(...after('morphnormal_vertex', `vFacing = objectNormal.z;\n${breezeNormal}`))
      .replace(...after('morphtarget_vertex', `vGarment = position * uUnit + uOrigin;\n${layerPosition}\n${breezePosition}`));
    shader.vertexShader = shader.vertexShader.replace(...after('project_vertex', layerDepth));
    shader.fragmentShader = shader.fragmentShader
      .replace(
        ...after(
          'common',
          `varying vec3 vGarment;
          varying float vFacing;
          uniform sampler2D uCrumple;
          ${layerPars}
          uniform float uLook[4];
          ${wipePars}
          ${prints ? printPars : ''}`,
        ),
      )
      .replace(
        '#include <color_fragment>',
        `${layerDiscard}
        vec2 metres = vNormalMapUv * uLook[0];
        ${this.slot === 'stitch' ? 'if (fract(metres.x / 0.0036) > 0.7) discard;' : ''}
        diffuseColor.rgb = pour(diffuseColor.rgb, vGarment);
        ${prints ? 'diffuseColor.rgb = printed(diffuseColor.rgb, vGarment, vFacing);' : ''}
        // Gaps between threads are darker, and no dye takes perfectly evenly.
        vec4 weave = texture2D(normalMap, vNormalMapUv);
        vec4 swell = texture2D(uCrumple, metres * 2.6);
        diffuseColor.rgb *= mix(1.0, 0.72 + 0.5 * weave.a, uLook[1]) * (0.975 + 0.05 * swell.a);
        // Baked light: folds, and the shaded inside of the garment.
        diffuseColor.rgb *= vColor.r * (gl_FrontFacing ? 1.0 : 0.58);`,
      )
      .replace(
        '#include <opaque_fragment>',
        // Fibres standing off the surface catch light at its edges. This is the
        // look of three.js's sheen for a tenth of its cost.
        `float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += (diffuseColor.rgb * 0.75 + 0.06) * edge * edge * edge * uLook[3] * vColor.r;
        #include <opaque_fragment>`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        // The line to extend is inside a chunk, so the chunk is written out first.
        // Both textures were read for the colour, and are used again here.
        ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz', 'weave.xyz').replace(
          'mapN.xy *= normalScale;',
          `mapN.xy *= normalScale;
            mapN.xy += (swell.xy * 2.0 - 1.0) * uLook[2] * 0.55;`,
        ),
      );
  }

  override customProgramCacheKey(): string {
    return `cloth:${this.slot === 'stitch'}:${this.slot === 'shell' && !!this.#effects.print}`;
  }
}

/** Depth for shadows, moved by the same breeze and tucked in the same way as the cloth it belongs to. */
export function createClothDepth(breeze: Breeze, layer: Layer): MeshDepthMaterial {
  // The default depth pass culls by side. Cloth is one sheet thick.
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, breezeUniforms(breeze), layerUniforms(layer));
    shader.vertexShader = shader.vertexShader
      .replace(...after('common', `attribute vec3 color;\n${breezePars}\n${layerPars}\nvarying vec2 vPlace;`))
      .replace(...after('morphtarget_vertex', `${layerShadow}\n${breezeDepth}`));
    shader.fragmentShader = shader.fragmentShader
      .replace(...after('common', `${layerPars}\nvarying vec2 vPlace;`))
      .replace(...after('clipping_planes_fragment', layerShadowDiscard));
  };
  material.customProgramCacheKey = () => 'cloth-depth';
  return material;
}
