'use client';

import { useEffect, type ReactNode } from 'react';
import { Wordmark } from '@/components/layout/Wordmark';
import { Button } from '@/components/ui';
import { Frame, type FrameItem } from '../../frame/Frame';
import styles from '../../frame/Frame.module.css';
import { Notice } from '../../parts/Notice';
import { useAdmin } from '../session';
import { SignIn } from './SignIn';

const HOME = '/admin/service';
const TEAM: FrameItem = { label: 'Team', href: `${HOME}/team`, icon: 'user' };
const items = (boss: boolean): readonly FrameItem[] => [
  { label: 'Overview', href: HOME, icon: 'chart' },
  { label: 'Pieces', href: `${HOME}/products`, icon: 'tag' },
  { label: 'Try-ons', href: `${HOME}/try-ons`, icon: 'camera' },
  ...(boss ? [TEAM] : []),
  { label: 'Settings', href: `${HOME}/settings`, icon: 'sliders' },
];
const BACK: readonly FrameItem[] = [{ label: 'Shop dashboard', href: '/admin', icon: 'back' }];

/** The pages that run the photo try-on service. It is a separate server with accounts of its own. */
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
      title="Photo try-on service"
      items={items(admin?.is_super_admin ?? false)}
      extra={BACK}
      home={HOME}
      who={admin && { name: admin.first_name, onSignOut: signOut }}
      ready={phase === 'in'}
    >
      {children}
    </Frame>
  );
}
