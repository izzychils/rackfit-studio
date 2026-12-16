import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ButtonLink } from '@/components/ui';
import styles from './status.module.css';

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="content" className={styles.page}>
        <h1 className="display">
          An empty <em>hanger</em>
        </h1>
        <p>There is no page at this address. It may have moved when the studio got its own front door.</p>
        <div>
          <ButtonLink href="/studio">Open the studio</ButtonLink>
          <ButtonLink href="/shop" tone="secondary">
            Browse the shop
          </ButtonLink>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
