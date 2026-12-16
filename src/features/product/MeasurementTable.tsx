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

export function MeasurementTable({ product, activeSizeId }: { product: Product; activeSizeId: string }) {
  const rows = ROWS.filter(([key]) => product.sizes.some((s) => s.garment[key]));
  return (
    <details className={styles.details}>
      <summary>All measurements</summary>
      <div className={styles.scroll}>
        <table className="numeric">
          <caption>
            Finished garment, in centimetres. These are the specifications the sample was cut to, not tape measurements of stock.
          </caption>
          <thead>
            <tr>
              <td />
              {product.sizes.map((s) => (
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
                {product.sizes.map((s) => (
                  <td key={s.id} data-active={s.id === activeSizeId}>
                    {s.garment[key] ?? 'n/a'}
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
