import Link from 'next/link';
import { FOOTER_NAV, SITE } from '@/config/site';
import { catalog } from '@/content';
import { anySamplePrice } from '@/domain/catalog/price';
import styles from './SiteFooter.module.css';
import { Wordmark } from './Wordmark';

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.about}>
          <Wordmark />
          <p>Clothes cut from real measurements, tried on a mannequin cut to yours.</p>
        </div>
        {FOOTER_NAV.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className={styles.small}>
        {SITE.title}. {anySamplePrice(catalog.products) ? 'Prices and measurements are samples.' : 'Measurements are samples.'}{' '}
        Product names are working names.
      </p>
    </footer>
  );
}
