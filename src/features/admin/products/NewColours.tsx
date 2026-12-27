import { Button, IconButton } from '@/components/ui';
import { Panel } from '../parts/Panel';
import { blankColor, type ColorRow } from './product-fields';
import styles from './products.module.css';
import type { FormPart } from './use-product-form';

const MOST = 16;

/** The colours a new product starts with. Their pictures come once it is saved. */
export function NewColours({ fields: { colors }, set, errorFor }: FormPart) {
  const change = (key: number, next: Partial<ColorRow>) =>
    set({ colors: colors.map((c) => (c.key === key ? { ...c, ...next } : c)) });
  const problem = errorFor('colorways');
  return (
    <Panel title="Colours" lead="At least one. Pictures come next, once it is saved.">
      <ul className={styles.colors}>
        {colors.map((c, i) => (
          <li key={c.key}>
            <label className={styles.hex}>
              <span className="sr-only">Shade of {c.label || `colour ${i + 1}`}</span>
              <input type="color" value={c.hex} onChange={(e) => change(c.key, { hex: e.currentTarget.value })} />
            </label>
            <input
              className={styles.small}
              aria-label={`Name of colour ${i + 1}`}
              placeholder="Name, e.g. Ocean"
              value={c.label}
              maxLength={64}
              aria-invalid={errorFor(`colorways.${i}.label`) !== undefined}
              onChange={(e) => change(c.key, { label: e.currentTarget.value })}
            />
            <IconButton
              icon="trash"
              label={`Remove ${c.label || `colour ${i + 1}`}`}
              disabled={colors.length === 1}
              onClick={() => set({ colors: colors.filter((other) => other.key !== c.key) })}
            />
          </li>
        ))}
      </ul>
      {problem && (
        <p className={styles.error} role="alert">
          {problem}
        </p>
      )}
      <div>
        <Button
          size="small"
          tone="secondary"
          icon="plus"
          disabled={colors.length >= MOST}
          onClick={() => set({ colors: [...colors, blankColor()] })}
        >
          Add a colour
        </Button>
      </div>
    </Panel>
  );
}
