import Link from 'next/link';
import { RoundButton } from '@/components/controls';
import { Icon } from '@/components/Icon';
import { catalog } from '@/content';
import { CATEGORIES } from '@/domain/catalog/schema';
import styles from './Header.module.css';
import { useReportInset } from './insets';
import { CATEGORY_LABEL } from './pieces';
import { useStudio } from './store';

export function Header() {
  const ref = useReportInset<HTMLElement>('header', () => 'top');
  const stage = useStudio((s) => s.stage);
  const category = useStudio((s) => s.category);
  const display = useStudio((s) => s.display);
  const reason = useStudio((s) => s.displayReason);
  const saved = useStudio((s) => s.saved);
  const { showCategory, setDisplay, open, back } = useStudio.getState();
  const look = saved && catalog.resolve(saved);
  const browsing = stage === 'browse';

  return (
    <header ref={ref} className={styles.header}>
      <div className={styles.bar} data-docked={!browsing}>
        {browsing ? (
          <button type="button" className={styles.wordmark} onClick={() => showCategory('tops')}>
            RackFit
          </button>
        ) : (
          <RoundButton
            icon="back"
            label={stage === 'fitting' ? 'Back to the piece' : `Back to ${CATEGORY_LABEL[category].toLowerCase()}`}
            onClick={back}
          />
        )}
        <div className={styles.actions}>
          {look && (
            <button type="button" className={styles.saved} onClick={() => open(saved)}>
              <Icon name="bookmark" size={17} filled />
              <span>
                <span className="sr-only">Saved look: </span>
                {look.product.name}, {look.size.label}
              </span>
            </button>
          )}
          <button
            type="button"
            className={styles.display}
            disabled={reason === 'no-webgl'}
            onClick={() => setDisplay(display === '3d' ? 'list' : '3d')}
          >
            <Icon name={display === '3d' ? 'list' : 'rack'} size={18} />
            {display === '3d' ? 'List view' : '3D view'}
          </button>
        </div>
      </div>
      {browsing && (
        <nav className={styles.tabs} aria-label="Categories">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" aria-current={c === category ? 'page' : undefined} onClick={() => showCategory(c)}>
              {CATEGORY_LABEL[c]}
            </button>
          ))}
        </nav>
      )}
      {display === 'list' && (reason === 'slow' || reason === 'no-webgl') && (
        <p className={styles.notice} role="status">
          {reason === 'slow'
            ? '3D was running slowly on this device, so this is the list view. '
            : 'This browser cannot show 3D, so this is the list view.'}
          {reason === 'slow' && (
            <button type="button" onClick={() => setDisplay('3d')}>
              Use 3D anyway
            </button>
          )}
        </p>
      )}
      <Link href="/privacy" className={styles.privacy}>
        Privacy
      </Link>
    </header>
  );
}
