import { ButtonLink } from '@/components/ui';
import styles from './StatusPage.module.css';

/** What an address with nothing at it shows, below the header. */
export function NothingHere() {
  return (
    <div className={styles.page}>
      <h1 className="display">
        An empty <em>hanger</em>
      </h1>
      <p>There is no page at this address. The piece may have left the shop, or the link may be old.</p>
      <div>
        <ButtonLink href="/studio">Open the studio</ButtonLink>
        <ButtonLink href="/shop" tone="secondary">
          Browse the shop
        </ButtonLink>
      </div>
    </div>
  );
}
