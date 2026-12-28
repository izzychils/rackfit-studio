import { Icon } from '@/components/ui';
import { SOURCE } from '@/domain/fit/trust';
import { Panel } from '../parts/Panel';
import panel from '../parts/Panel.module.css';
import { adviceChecks } from './advice';
import type { Fields } from './product-fields';
import styles from './products.module.css';

/** What a shopper is told about these numbers, and what would make the advice better. */
export function AdviceChecks({ fields }: { fields: Fields }) {
  const checks = adviceChecks(fields);
  const { title, text } = SOURCE[fields.provenance];
  const open = checks.filter((c) => !c.done).length;
  return (
    <Panel
      title="How far the advice can be trusted"
      lead={
        open === 0
          ? 'Nothing is missing. The advice is as good as the size chart.'
          : 'Shoppers get advice already, but they should not rely on it until the rest of this is done.'
      }
    >
      <ul className={styles.checks}>
        {checks.map((c) => (
          <li key={c.text} data-done={c.done}>
            <Icon name={c.done ? 'check' : 'alert'} size={18} />
            <span>
              <span className="sr-only">{c.done ? 'Done: ' : 'To do: '}</span>
              {c.text}
            </span>
          </li>
        ))}
      </ul>
      <p className={panel.quiet}>
        Shoppers read this beside the advice: “{title} {text}”
      </p>
      <p className={panel.quiet}>
        {fields.category === 'shoes'
          ? 'There is no box for how wide a shoe is, because the shop’s records have no place for it yet. If it runs wide or narrow, say so in the description.'
          : 'There is no box for how much one finished piece may differ from the next, because the shop’s records have no place for it yet. If yours vary a lot, say so in the description.'}
      </p>
    </Panel>
  );
}
