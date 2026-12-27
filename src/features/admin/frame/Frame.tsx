'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Wordmark } from '@/components/layout/Wordmark';
import { Icon, Skeleton, type IconName } from '@/components/ui';
import styles from './Frame.module.css';

export interface FrameItem {
  label: string;
  href: string;
  icon: IconName;
}

interface FrameProps {
  /** Said under the name, e.g. "Dashboard". */
  title: string;
  items: readonly FrameItem[];
  /** Links to somewhere else, under the pages. */
  extra?: readonly FrameItem[];
  /** The path of the first page. It is only current on its own address. */
  home: string;
  who: { name: string; role?: string; onSignOut: () => void } | null;
  /** False while it is not known yet who is here. */
  ready: boolean;
  children: ReactNode;
}

/** The menu around every dashboard page. */
export function Frame({ title, items, extra = [], home, who, ready, children }: FrameProps) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On a phone the links scroll sideways, and the one you are on must not hide past the edge.
  useEffect(() => {
    nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  }, [path, ready, items.length]);
  const here = (href: string) => (href === home ? path === href : path.startsWith(href));
  return (
    <div className={styles.shell}>
      <header className={styles.side}>
        <div className={styles.brand}>
          <Wordmark />
          <span>{title}</span>
        </div>
        <nav ref={nav} aria-label={title}>
          {items.map((item) => (
            <Link key={item.href} href={item.href} aria-current={here(item.href) ? 'page' : undefined}>
              <Icon name={item.icon} size={19} />
              {item.label}
            </Link>
          ))}
          {extra.map((item) => (
            <Link key={item.href} href={item.href} className={styles.extra}>
              <Icon name={item.icon} size={19} />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className={styles.who}>
          {/* A new tab, so the shop is always loaded fresh and the work here stays put. */}
          <a href="/shop" target="_blank">
            <Icon name="eye" size={19} />
            See the shop
          </a>
          {who && (
            <button type="button" onClick={who.onSignOut}>
              <Icon name="exit" size={19} />
              <span>
                Sign out{' '}
                <small>
                  {who.name}
                  {who.role && `, ${who.role}`}
                </small>
              </span>
            </button>
          )}
        </div>
      </header>
      <main id="content" className={styles.main} tabIndex={-1}>
        {ready ? (
          children
        ) : (
          <div className={styles.waiting} role="status" aria-label="Loading the dashboard">
            <Skeleton width={260} height={46} />
            <Skeleton height={140} />
            <Skeleton height={320} />
          </div>
        )}
      </main>
    </div>
  );
}
