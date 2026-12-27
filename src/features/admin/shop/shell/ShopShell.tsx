'use client';

import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Wordmark } from '@/components/layout/Wordmark';
import { Button } from '@/components/ui';
import { can, ROLE_INFO, type Permission } from '@/domain/shop/roles';
import { Frame, type FrameItem } from '../../frame/Frame';
import styles from '../../frame/Frame.module.css';
import { Notice } from '../../parts/Notice';
import { useStaff } from '../session';
import { ShopSignIn } from './ShopSignIn';

const HOME = '/admin';
const PAGES: readonly (FrameItem & { needs?: Permission })[] = [
  { label: 'Overview', href: HOME, icon: 'chart' },
  { label: 'Products', href: '/admin/products', icon: 'tag', needs: 'catalog.read' },
  { label: 'Categories', href: '/admin/categories', icon: 'layers', needs: 'catalog.read' },
  { label: 'Orders', href: '/admin/orders', icon: 'cart', needs: 'orders.read' },
  { label: 'Delivery', href: '/admin/delivery', icon: 'truck', needs: 'settings.write' },
  { label: 'Staff', href: '/admin/staff', icon: 'user', needs: 'staff.write' },
  { label: 'Audit', href: '/admin/audit', icon: 'clock', needs: 'audit.read' },
  { label: 'Settings', href: '/admin/settings', icon: 'sliders', needs: 'settings.write' },
];
const SERVICE: readonly FrameItem[] = [{ label: 'Photo try-on service', href: '/admin/service', icon: 'camera' }];

/** Nothing inside renders until someone with a role is here, and only the pages that role may open. */
export function ShopShell({ children }: { children: ReactNode }) {
  const { session, stuck, load, signOut } = useStaff();
  const path = usePathname();
  useEffect(() => void load(), [load]);

  if (!session && stuck)
    return (
      <main className={styles.alone} id="content">
        <Wordmark />
        <Notice
          tone="alert"
          action={
            <Button tone="secondary" size="small" onClick={() => void load()}>
              Try again
            </Button>
          }
        >
          The dashboard did not load. {stuck}
        </Notice>
      </main>
    );
  if (session && !session.role) return <ShopSignIn session={session} />;

  const role = session?.role ?? null;
  const allowed = PAGES.filter((p) => !p.needs || (role && can(role, p.needs)));
  const page = PAGES.find((p) => p.href !== HOME && path.startsWith(p.href));
  const shut = page && role && !allowed.includes(page);
  return (
    <Frame
      title="Dashboard"
      items={allowed}
      extra={session?.service ? SERVICE : []}
      home={HOME}
      who={
        session?.account && role
          ? { name: session.account.name, role: ROLE_INFO[role].label, onSignOut: () => void signOut() }
          : null
      }
      ready={session !== null}
    >
      {session?.account?.demo && role && (
        <Notice>
          You are looking around as a made-up {ROLE_INFO[role].label.toLowerCase()}. Buyers’ details are hidden.{' '}
          {session.temporary && 'Changes work, but are forgotten when the server restarts.'}
        </Notice>
      )}
      {shut ? (
        <Notice tone="alert">
          {ROLE_INFO[role].label} cannot open {page.label}. Ask an owner if you need it.
        </Notice>
      ) : (
        children
      )}
    </Frame>
  );
}
