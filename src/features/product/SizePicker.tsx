import { Segments } from '@/components/controls';
import type { Selection } from '@/domain/catalog/catalog';
import type { SizeSpec } from '@/domain/catalog/schema';
import { useStudio } from '@/features/studio/store';
import styles from './SizePicker.module.css';

/** The two numbers that say most about a size, at a glance. */
function keyMeasurements({ garment, footLengthMm }: SizeSpec): string {
  if (footLengthMm) return `Cut for a ${footLengthMm} mm foot`;
  if (garment.chest && garment.length) return `Chest ${garment.chest} cm, length ${garment.length} cm`;
  if (garment.waist && garment.inseam) return `Waist ${garment.waist} cm, inseam ${garment.inseam} cm`;
  return 'Measurements not supplied';
}

export function SizePicker({ selection: { product, size } }: { selection: Selection }) {
  const selectSize = useStudio((s) => s.selectSize);
  if (product.sizes.length === 1) return <p className={styles.single}>{size.label}</p>;
  const label = size.system === 'EU' ? 'EU size' : 'Size';
  const options = product.sizes.map((s) => ({ value: s.id, label: s.label, disabled: !s.available }));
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
        onChange={selectSize}
        className={options.length > 6 ? styles.many : ''}
      />
    </div>
  );
}
