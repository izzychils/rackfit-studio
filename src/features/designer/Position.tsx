import { useId, useState } from 'react';
import { Button } from '@/components/ui';
import { GOOD_DPI } from '@/domain/design/placement';
import { PRINT_CM } from './artboard';
import styles from './Position.module.css';
import type { Artboard } from './use-artboard';

const round = (n: number, places = 0) => Number(n.toFixed(places));

/** Where the picked piece is, in numbers that can be typed. */
export function Position({ artboard }: { artboard: Artboard }) {
  const { picked, place, align, bringIn } = artboard;
  if (!picked) return null;
  const { mark, inside, dpi } = picked;
  return (
    <div className={styles.position}>
      <div className={styles.fields} role="group" aria-label="Position and size">
        <Field label="Across" unit="%" value={round(mark.x * 100)} onSet={(v) => place({ x: v / 100 })} />
        <Field label="Down" unit="%" value={round(mark.y * 100)} onSet={(v) => place({ y: v / 100 })} />
        <Field
          label="Width"
          unit="cm"
          value={round(mark.width * PRINT_CM.widthCm, 1)}
          onSet={(v) => v > 0 && place({ width: v / PRINT_CM.widthCm })}
        />
        <Field label="Turn" unit="°" value={round(mark.angle)} onSet={(v) => place({ angle: v })} />
      </div>
      <div className={styles.align} role="group" aria-label="Line up">
        <Button size="small" tone="secondary" onClick={() => align('left')}>
          Left
        </Button>
        <Button size="small" tone="secondary" onClick={() => align('center')}>
          Centre
        </Button>
        <Button size="small" tone="secondary" onClick={() => align('right')}>
          Right
        </Button>
      </div>
      {!inside && (
        <p className={styles.warning} role="alert">
          Part of this is outside the dashed box, so it would not be printed.
          <Button size="small" tone="secondary" onClick={bringIn}>
            Bring it inside
          </Button>
        </p>
      )}
      {dpi !== null && dpi < GOOD_DPI && (
        <p className={styles.warning} role="status">
          At this size the picture has {dpi} dots per inch, so it may print soft. Make it smaller, or use a larger file.
        </p>
      )}
    </div>
  );
}

interface FieldProps {
  label: string;
  unit: string;
  value: number;
  onSet: (value: number) => void;
}

/** Holds what is being typed, and only hands on a finished number. */
function Field({ label, unit, value, onSet }: FieldProps) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const finish = () => {
    const next = Number(typed);
    if (typed !== null && typed.trim() !== '' && Number.isFinite(next) && next !== value) onSet(next);
    setTyped(null);
  };
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={typed ?? String(value)}
          onChange={(e) => setTyped(e.currentTarget.value)}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === 'Enter') finish();
            const step = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            setTyped(null);
            onSet(value + step);
          }}
        />
        {unit}
      </span>
    </div>
  );
}
