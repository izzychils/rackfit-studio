/** How a top is constructed. Its measurements live in the catalogue. */
export interface TopStyle {
  neckline: 'crew' | 'vee' | 'scoop' | 'stand' | 'collar' | 'camp' | 'hood';
  /** Ribbed hem, cuffs and neckband, height in cm. 0 means a plain hem. */
  ribHem: number;
  ribCuff: number;
  ribNeck: number;
  /** `placket` buttons a third of the way down, `half-zip` zips as far. */
  closure: 'none' | 'zip' | 'half-zip' | 'buttons' | 'placket';
  pockets: 'none' | 'welt' | 'chest' | 'chest-pair' | 'kangaroo' | 'patch';
  /** Resistance to folding. Higher is a stiffer, smoother cloth. */
  bend: number;
  /** Cloth thickness in cm, including padding. */
  thickness: number;
  /** Horizontal rows of padding: spacing and rise in cm. */
  quilt?: { pitch: number; rise: number };
  /** Shirt-tail hem: how far the side seams rise above the front, in cm. */
  tail?: number;
  /** Visible rows of thread along hems, plackets and pockets. */
  topstitch?: boolean;
  /** Sleeves in the trim colour. */
  contrastSleeves?: boolean;
}

export const cm = (v: number) => v / 100;
