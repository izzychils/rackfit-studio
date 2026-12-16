import type { GarmentMeasurements, ProductInput } from '../../domain/catalog/schema.ts';

type SizeInput = ProductInput['sizes'][number];
type Dimension = keyof GarmentMeasurements;

/**
 * Reads a spec sheet the way a pattern cutter writes one: sizes across the top,
 * points of measure down the side. All values in cm, circumferences in full.
 */
export function specSheet(
  sizes: readonly string[],
  rows: Partial<Record<Dimension, readonly number[]>>,
  system: SizeInput['system'] = 'alpha',
): SizeInput[] {
  return sizes.map((label, column) => {
    const garment: GarmentMeasurements = {};
    for (const [dimension, values] of Object.entries(rows) as [Dimension, readonly number[]][]) {
      const value = values[column];
      if (value === undefined) throw new Error(`Spec sheet row "${dimension}" has no value for size ${label}`);
      garment[dimension] = value;
    }
    return { id: label.toLowerCase(), label, system, garment, provenance: 'sample-spec' };
  });
}

/** One-size and footwear rows, which have no garment measurements. */
export function footwearSizes(rows: readonly (readonly [eu: number, footLengthMm: number])[]): SizeInput[] {
  return rows.map(([eu, footLengthMm]) => ({
    id: String(eu),
    label: String(eu),
    system: 'EU',
    garment: {},
    footLengthMm,
    provenance: 'sample-spec',
  }));
}
