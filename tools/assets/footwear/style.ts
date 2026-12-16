export interface ShoeStyle {
  shape: 'sneaker' | 'runner' | 'boot' | 'loafer' | 'slide';
  /** Height of the collar at the heel, in metres. */
  collar: number;
  laces: boolean;
  /** Midsole thickness at the heel and forefoot, in metres. */
  heel: number;
  forefoot: number;
  mark: 'arc' | 'panel' | 'wave' | 'none';
}
