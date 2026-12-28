import Link from 'next/link';
import { Wordmark } from '@/components/layout/Wordmark';
import { Button, Icon } from '@/components/ui';
import { CartButton } from '@/features/cart/CartButton';
import { useSavedPieces } from '@/features/saved/store';
import styles from './Header.module.css';
import { useReportInset } from './insets';
import { CATEGORY_LABEL, openCategories } from './pieces';
import { useLastTried } from './persist';
import { useStudio } from './store';

export function Header() {
  const ref = useReportInset<HTMLElement>('header', () => 'top');
  const stage = useStudio((s) => s.stage);
  const category = useStudio((s) => s.category);
  const display = useStudio((s) => s.display);
  const reason = useStudio((s) => s.displayReason);
  const { pieces } = useSavedPieces();
  const last = useLastTried((s) => s.last);
  const { showCategory, setDisplay, back, tryOn } = useStudio.getState();
  const browsing = stage === 'browse';

  return (
    <header ref={ref} className={styles.header}>
      <div className={styles.bar} data-docked={!browsing}>
        {browsing ? (
          <Wordmark />
        ) : (
          <Button tone="secondary" size="small" icon="back" onClick={back}>
            {stage === 'fitting' ? 'About this piece' : `All ${CATEGORY_LABEL[category].toLowerCase()}`}
          </Button>
        )}
        <div className={styles.actions}>
          {browsing && last && (
            <Button tone="secondary" size="small" icon="figure" className={styles.outfit} onClick={() => tryOn(last)}>
              Your outfit
            </Button>
          )}
          {browsing && (
            <Link href="/saved" className={styles.saved} aria-label={`Saved pieces, ${pieces.length}`}>
              <Icon name="bookmark" size={19} filled={pieces.length > 0} />
              {pieces.length > 0 && <span aria-hidden>{pieces.length}</span>}
            </Link>
          )}
          <CartButton />
          {reason !== 'no-webgl' && (
            <Button
              tone="secondary"
              size="small"
              icon={display === '3d' ? 'list' : 'rack'}
              onClick={() => setDisplay(display === '3d' ? 'list' : '3d')}
            >
              {display === '3d' ? 'List view' : '3D view'}
            </Button>
          )}
        </div>
      </div>
      {browsing && (
        <nav className={styles.tabs} aria-label="Categories">
          {openCategories().map((c) => (
            <button key={c} type="button" aria-current={c === category ? 'page' : undefined} onClick={() => showCategory(c)}>
              {CATEGORY_LABEL[c]}
            </button>
          ))}
        </nav>
      )}
      {/* Only here, where the header is part of the page. Anywhere else it would lie on top of a panel. */}
      {browsing && display === 'list' && (reason === 'slow' || reason === 'no-webgl') && (
        <p className={styles.notice} role="status">
          {reason === 'slow'
            ? '3D was running slowly on this device, so these are pictures. The mannequin still wears everything. '
            : 'This browser cannot show 3D, so these are pictures. The mannequin still wears everything in the fitting room.'}
          {reason === 'slow' && (
            <button type="button" onClick={() => setDisplay('3d')}>
              Use 3D anyway
            </button>
          )}
        </p>
      )}
    </header>
  );
}
