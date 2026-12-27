import type { GarmentMeasurements, Product } from '@/domain/catalog/schema';
import styles from './MeasurementTable.module.css';

const ROWS: readonly (readonly [keyof GarmentMeasurements, string])[] = [
  ['chest', 'Chest, around'],
  ['waist', 'Waist, around'],
  ['hip', 'Hip, around'],
  ['thigh', 'Thigh, around'],
  ['shoulder', 'Shoulder, across'],
  ['length', 'Length'],
  ['sleeve', 'Sleeve'],
  ['inseam', 'Inseam'],
  ['hem', 'Hem, around'],
];

/** One of the shop's own pieces, whose spec sheet this site was made with. */
export const MeasurementTable = ({ product, activeSizeId }: { product: Product; activeSizeId: string }) => (
  <SizeChart
    sizes={product.sizes.map((s) => ({ id: s.id, label: s.label, measurements: s.garment }))}
    activeSizeId={activeSizeId}
    note="Finished garment, in centimetres. These are the specifications the sample was cut to, not tape measurements of stock."
  />
);

interface SizeChartProps {
  sizes: readonly { id: string; label: string; measurements: GarmentMeasurements }[];
  activeSizeId: string;
  note: string;
}

export function SizeChart({ sizes, activeSizeId, note }: SizeChartProps) {
  const rows = ROWS.filter(([key]) => sizes.some((s) => s.measurements[key]));
  return (
    <details className={styles.details}>
      <summary>All measurements</summary>
      <div className={styles.scroll}>
        <table className="numeric">
          <caption>{note}</caption>
          <thead>
            <tr>
              <td />
              {sizes.map((s) => (
                <th key={s.id} scope="col" data-active={s.id === activeSizeId}>
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([key, label]) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                {sizes.map((s) => (
                  <td key={s.id} data-active={s.id === activeSizeId}>
                    {s.measurements[key] ?? 'n/a'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
