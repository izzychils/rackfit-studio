'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ButtonLink, Icon } from '@/components/ui';
import { MAIN_NAV } from '@/config/site';
import { useAccount } from '@/features/auth/store';
import { CartButton } from '@/features/cart/CartButton';
import { useSavedPieces } from '@/features/saved/store';
import styles from './SiteHeader.module.css';
import { Wordmark } from './Wordmark';

export function SiteHeader() {
  const path = usePathname();
  const account = useAccount();
  const { pieces } = useSavedPieces();
  // Remembering the page it was opened on closes the menu on arrival.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;

  return (
    <header className={styles.header}>
      <a className={styles.skip} href="#content">
        Skip to content
      </a>
      <div className={styles.bar}>
        <Wordmark />
        <nav id="site-menu" className={styles.nav} data-open={open} aria-label="Main">
          {MAIN_NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={path.startsWith(item.href) ? 'page' : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className={styles.actions}>
          <Link href="/saved" className={styles.icon} aria-label={`Saved pieces, ${pieces.length}`}>
            <Icon name="bookmark" filled={pieces.length > 0} />
            {pieces.length > 0 && <span aria-hidden>{pieces.length}</span>}
          </Link>
          <CartButton />
          {account ? (
            <Link href="/account" className={styles.account}>
              <span aria-hidden>{account.name[0]}</span>
              <span className={styles.name}>{account.name}</span>
            </Link>
          ) : (
            <ButtonLink href="/sign-in" tone="secondary" size="small" className={styles.signIn}>
              Sign in
            </ButtonLink>
          )}
          <button
            type="button"
            className={styles.menu}
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpenOn(open ? null : path)}
          >
            <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
    </header>
  );
}
