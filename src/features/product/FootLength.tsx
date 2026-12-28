import { useId, useState } from 'react';
import type { Product } from '@/domain/catalog/schema';
import { FOOT_LENGTH_MM, footwearGuidance, type FootwearGuidance } from '@/domain/fit/footwear';
import { SOURCE, sourceOf } from '@/domain/fit/trust';
import { useStudio } from '@/features/studio/store';
import styles from './FootLength.module.css';

const HELP = 'Heel to longest toe, standing. It is compared with this shoe’s own chart.';
const RANGE = `Enter a length from ${FOOT_LENGTH_MM.min} to ${FOOT_LENGTH_MM.max} mm.`;

function explain(g: FootwearGuidance): string {
  switch (g.kind) {
    case 'match':
      return g.spareMm === 0
        ? `EU ${g.size.label} is cut for exactly that length.`
        : `EU ${g.size.label} is cut for a foot ${g.spareMm} mm longer than yours.`;
    case 'outside-range':
      return `That is outside this shoe’s chart. The nearest is EU ${g.nearest.label}, cut for a foot ${Math.abs(g.differenceMm)} mm ${g.differenceMm > 0 ? 'longer' : 'shorter'}.`;
    case 'no-chart':
      return 'This shoe has no size chart, so there is nothing to compare with.';
  }
}

/** A lookup in this brand's own chart. Nothing is read from a photo. */
export function FootLength({ product }: { product: Product }) {
  const id = useId();
  const [text, setText] = useState('');
  const selectSize = useStudio((s) => s.selectSize);
  const mm = Number(text);
  const valid = text !== '' && mm >= FOOT_LENGTH_MM.min && mm <= FOOT_LENGTH_MM.max;
  const guidance = valid ? footwearGuidance(product, mm) : null;
  const source = SOURCE[sourceOf(product)];
  return (
    <div className={styles.foot}>
      <label htmlFor={id}>Your foot length</label>
      <span className={styles.field}>
        <input
          id={id}
          className="numeric"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          placeholder="268"
          maxLength={3}
          aria-describedby={`${id}-help`}
          onChange={(e) => setText(e.currentTarget.value.replace(/\D/g, ''))}
        />
        mm
      </span>
      <p id={`${id}-help`} role="status">
        {guidance ? explain(guidance) : text.length === 3 ? RANGE : HELP}
      </p>
      {guidance?.kind === 'match' && (
        <button type="button" onClick={() => selectSize(guidance.size.id)}>
          Choose EU {guidance.size.label}
        </button>
      )}
      <p>
        This compares length only. The seller has not said how wide this shoe is or how it is shaped inside, so a wide or narrow
        foot may need another size.
      </p>
      <p>
        <b>{source.title}</b> {source.text} The 3D shoe comes in one size and shows the look, not the fit.
      </p>
    </div>
  );
}
