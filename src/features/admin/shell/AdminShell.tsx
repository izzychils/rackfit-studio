'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type ReactNode } from 'react';
import { Wordmark } from '@/components/layout/Wordmark';
import { Button, Icon, Skeleton, type IconName } from '@/components/ui';
import { Notice } from '../parts/Notice';
import { useAdmin } from '../session';
import styles from './AdminShell.module.css';
import { SignIn } from './SignIn';

const NAV: readonly { label: string; href: string; icon: IconName; boss?: true }[] = [
  { label: 'Overview', href: '/admin', icon: 'chart' },
  { label: 'Products', href: '/admin/products', icon: 'tag' },
  { label: 'Try-ons', href: '/admin/try-ons', icon: 'camera' },
  { label: 'Team', href: '/admin/team', icon: 'user', boss: true },
  { label: 'Settings', href: '/admin/settings', icon: 'sliders' },
];

/** The frame around every dashboard page. Nothing inside renders until someone is signed in. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { phase, admin, note, start, signOut } = useAdmin();
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  useEffect(() => void start(), [start]);
  // On a phone the links scroll sideways, and the one you are on must not hide past the edge.
  useEffect(() => {
    nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
  }, [path, phase, admin]);

  if (phase === 'out') return <SignIn />;
  if (phase === 'stuck')
    return (
      <main className={styles.alone} id="content">
        <Wordmark />
        <Notice
          tone="alert"
          action={
            <Button tone="secondary" size="small" onClick={() => void start()}>
              Try again
            </Button>
          }
        >
          The RackFit API did not answer. {note}
        </Notice>
      </main>
    );

  const here = (href: string) => (href === '/admin' ? path === href : path.startsWith(href));
  return (
    <div className={styles.shell}>
      <header className={styles.side}>
        <div className={styles.brand}>
          <Wordmark />
          <span>Dashboard</span>
        </div>
        <nav ref={nav} aria-label="Dashboard">
          {NAV.filter((item) => !item.boss || admin?.is_super_admin).map((item) => (
            <Link key={item.href} href={item.href} aria-current={here(item.href) ? 'page' : undefined}>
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
          {admin && (
            <button type="button" onClick={signOut}>
              <Icon name="exit" size={19} />
              <span>
                Sign out <small>{admin.first_name}</small>
              </span>
            </button>
          )}
        </div>
      </header>
      <main id="content" className={styles.main} tabIndex={-1}>
        {phase === 'in' ? (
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
