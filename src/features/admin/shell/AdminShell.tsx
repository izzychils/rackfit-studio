'use client';

import { useEffect, type ReactNode } from 'react';
import { Wordmark } from '@/components/layout/Wordmark';
import { Button } from '@/components/ui';
import { Frame, type FrameItem } from '../frame/Frame';
import styles from '../frame/Frame.module.css';
import { Notice } from '../parts/Notice';
import { useAdmin } from '../session';
import { SignIn } from './SignIn';

const HOME = '/admin';
const TEAM: FrameItem = { label: 'Team', href: `${HOME}/team`, icon: 'shield' };
const items = (boss: boolean): readonly FrameItem[] => [
  { label: 'Overview', href: HOME, icon: 'chart' },
  { label: 'Orders', href: `${HOME}/orders`, icon: 'cart' },
  { label: 'Products', href: `${HOME}/products`, icon: 'tag' },
  { label: 'Customers', href: `${HOME}/customers`, icon: 'user' },
  { label: 'Designs', href: `${HOME}/designs`, icon: 'spark' },
  { label: 'Try-ons', href: `${HOME}/try-ons`, icon: 'camera' },
  ...(boss ? [TEAM] : []),
  { label: 'Settings', href: `${HOME}/settings`, icon: 'sliders' },
];

/** Everything behind the shop. Staff have accounts of their own, apart from shoppers'. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { phase, admin, note, start, signOut } = useAdmin();
  useEffect(() => void start(), [start]);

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
  return (
    <Frame
      title="Dashboard"
      items={items(admin?.is_super_admin ?? false)}
      home={HOME}
      who={admin && { name: admin.first_name, onSignOut: signOut }}
      ready={phase === 'in'}
    >
      {children}
    </Frame>
  );
}
