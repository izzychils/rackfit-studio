import { Segments } from '@/components/ui';
import type { Product, SizeSpec } from '@/domain/catalog/schema';
import styles from './SizePicker.module.css';

/** The two numbers that say most about a size, at a glance. */
function keyMeasurements({ garment, footLengthMm }: SizeSpec): string {
  if (footLengthMm) return `Cut for a ${footLengthMm} mm foot`;
  if (garment.chest && garment.length) return `Chest ${garment.chest} cm, length ${garment.length} cm`;
  if (garment.waist && garment.inseam) return `Waist ${garment.waist} cm, inseam ${garment.inseam} cm`;
  if (garment.waist && garment.length) return `Waist ${garment.waist} cm, length ${garment.length} cm`;
  return 'Measurements not supplied';
}

interface SizePickerProps {
  product: Product;
  value: string;
  onChange: (sizeId: string) => void;
  /** Closes the sizes that have run out. Without it every size can be looked at. */
  soldOut?: (sizeId: string) => boolean;
}

export function SizePicker({ product, value, onChange, soldOut }: SizePickerProps) {
  const size = product.sizes.find((s) => s.id === value) ?? product.sizes[0]!;
  if (product.sizes.length === 1) return <p className={styles.single}>{size.label}</p>;
  const label = size.system === 'EU' ? 'EU size' : 'Size';
  const options = product.sizes.map((s) => ({ value: s.id, label: s.label, disabled: !s.available || soldOut?.(s.id) }));
  return (
    <div className={styles.picker}>
      <div className={styles.head}>
        <p aria-hidden>{label}</p>
        <p className="numeric" role="status">
          {keyMeasurements(size)}
        </p>
      </div>
      <Segments
        name="size"
        legend={label}
        options={options}
        value={size.id}
        onChange={onChange}
        className={options.length > 6 ? styles.many! : ''}
      />
    </div>
  );
}
