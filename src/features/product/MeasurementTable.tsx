import type { GarmentMeasurements, Product } from '@/domain/catalog/schema';
import { SOURCE, sourceOf } from '@/domain/fit/trust';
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

interface MeasurementTableProps {
  product: Product;
  activeSizeId: string;
}

export function MeasurementTable({ product, activeSizeId }: MeasurementTableProps) {
  const { sizes } = product;
  const rows = ROWS.filter(([key]) => sizes.some((s) => s.garment[key]));
  if (rows.length === 0) return null;
  const { title, text } = SOURCE[sourceOf(product)];
  return (
    <details className={styles.details}>
      <summary>All measurements</summary>
      <div className={styles.scroll}>
        <table className="numeric">
          <caption>
            The piece itself, in centimetres. {title} {text}
          </caption>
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
