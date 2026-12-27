import { Wordmark } from '@/components/layout/Wordmark';
import { ButtonLink } from '@/components/ui';
import styles from './SignIn.module.css';

/** Shown when this site was built without the address of an API. */
export function NotConnected() {
  return (
    <main className={styles.page} id="content">
      <div className={styles.card}>
        <Wordmark />
        <div>
          <h1 className="display">Not connected yet</h1>
          <p>These pages run photo try-on through the RackFit API, and this site has not been told where that is.</p>
        </div>
        <ol className={styles.steps}>
          <li>
            Set <code>RACKFIT_API_ORIGIN</code> to the API’s address, for example <code>https://api.example.com</code>.
          </li>
          <li>Build and deploy the site again. The address is read while building.</li>
          <li>
            On the API, add this site’s address to <code>PUBLIC_ORIGINS</code>.
          </li>
        </ol>
        <ButtonLink href="/admin" tone="secondary">
          Back to the shop dashboard
        </ButtonLink>
      </div>
    </main>
  );
}
