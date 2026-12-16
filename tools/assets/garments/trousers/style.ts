/** How a pair of trousers is constructed. Measurements live in the catalogue. */
export interface TrouserStyle {
  bend: number;
  /** Cloth thickness in cm. */
  thickness: number;
  pockets: 'slant' | 'jean' | 'cargo';
  /** Ribbed ankle, height in cm. 0 means a plain hem. */
  ribCuff?: number;
  /** An elastic waist with a drawcord instead of a waistband, fly and loops. */
  elastic?: boolean;
  /** A pressed line down the front of each leg. */
  crease?: boolean;
  topstitch?: boolean;
}
