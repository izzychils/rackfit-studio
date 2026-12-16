import { Color, MeshPhysicalMaterial, Vector2 } from 'three';

/** How far, in metres, skin loses depth ties against cloth. */
const DEPTH_BIAS = 0.01;

/**
 * Satin fibreglass, like a shop mannequin. Vertex red marks the fitted base
 * layer, which is the same finish a few shades deeper.
 */
export class BodyMaterial extends MeshPhysicalMaterial {
  readonly #layer = { value: new Color() };
  /** Heights between which the hips are fully covered, in metres. */
  readonly #covered = { value: new Vector2(1, 0) };
  /** Feet below this height are inside a closed shoe. */
  readonly #shod = { value: 0 };
  readonly #unit = { value: new Vector2(1, 0) };

  constructor(hex: string) {
    super({
      name: 'body',
      color: hex,
      roughness: 0.46,
      clearcoat: 0.22,
      clearcoatRoughness: 0.42,
      envMapIntensity: 0.95,
    });
    this.setTone(hex);
  }

  setTone(hex: string): void {
    this.color.set(hex);
    this.#layer.value.set(hex).multiplyScalar(0.62).lerp(new Color('#4b4450'), 0.18);
  }

  /** Files store quantised positions: metres per unit, and the height of zero. */
  setScale(unit: number, origin: number): void {
    this.#unit.value.set(unit, origin);
  }

  /** Leaves out the hips where a top overlaps what is worn below it. */
  coverAround(hem: number | undefined): void {
    if (hem === undefined) this.#covered.value.set(1, 0);
    else this.#covered.value.set(hem - 0.18, hem + 0.07);
  }

  /** Leaves out the part of each foot a closed shoe hides, in metres. */
  coverFeet(height: number): void {
    this.#shod.value = height;
  }

  override onBeforeCompile(shader: Parameters<MeshPhysicalMaterial['onBeforeCompile']>[0]): void {
    Object.assign(shader.uniforms, { uLayer: this.#layer, uCovered: this.#covered, uShod: this.#shod, uUnit: this.#unit });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 color;\nuniform vec2 uUnit;\nvarying vec3 vSkin;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSkin = vec3(color.r, color.b, position.y * uUnit.x + uUnit.y);',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        // Only depth moves back, never the silhouette, so a sleeve that rests
        // on the arm is drawn over it instead of flickering through it.
        vec4 behind = projectionMatrix * (mvPosition - vec4(0.0, 0.0, ${DEPTH_BIAS}, 0.0));
        gl_Position.z = behind.z / behind.w * gl_Position.w;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vSkin;\nuniform vec3 uLayer;\nuniform vec2 uCovered;\nuniform float uShod;',
      )
      .replace(
        '#include <color_fragment>',
        `if (vSkin.z < uShod) discard;
        if (vSkin.y < 0.5 && vSkin.z > uCovered.x && vSkin.z < uCovered.y) discard;
        float layered = smoothstep(0.48, 0.52, vSkin.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, uLayer, layered);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, layered);',
      );
  }

  override customProgramCacheKey(): string {
    return 'body';
  }
}
