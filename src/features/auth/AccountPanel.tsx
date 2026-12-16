'use client';

import { useRouter } from 'next/navigation';
import { Button, ButtonLink, Card, EmptyState } from '@/components/ui';
import { useSavedPieces } from '@/features/saved/store';
import styles from './AccountPanel.module.css';
import { useAccount, useAuth } from './store';

export function AccountPanel() {
  const router = useRouter();
  const account = useAccount();
  const signOut = useAuth((s) => s.signOut);
  const { pieces } = useSavedPieces();
  if (account === undefined) return null;
  if (!account)
    return (
      <EmptyState icon="user" title="You are not signed in" action={<ButtonLink href="/sign-in">Sign in</ButtonLink>}>
        An account is optional. Everything in RackFit works without one.
      </EmptyState>
    );
  return (
    <div className={styles.panel}>
      <Card className={styles.who!}>
        <span className={styles.face} aria-hidden>
          {account.name[0]}
        </span>
        <div>
          <h2>{account.name}</h2>
          <p>{account.guest ? 'Browsing as a guest' : account.email}</p>
        </div>
        <Button
          tone="secondary"
          size="small"
          onClick={() => {
            void signOut().then(() => router.push('/'));
          }}
        >
          Sign out
        </Button>
      </Card>
      <Card>
        <h2>Saved pieces</h2>
        <p>{pieces.length === 0 ? 'None yet.' : `${pieces.length} waiting in this browser.`}</p>
        <ButtonLink href="/saved" tone="secondary" size="small" trailing="arrow">
          Open saved
        </ButtonLink>
      </Card>
      <Card>
        <h2>Measurements</h2>
        <p>RackFit never stores them. Set them in the fitting room, and they are gone when you close the page.</p>
        <ButtonLink href="/studio?item=halo-bomber&room=avatar" tone="secondary" size="small" trailing="arrow">
          Open the fitting room
        </ButtonLink>
      </Card>
      <p className={styles.demo}>This account is a demo. It lives in this browser and protects nothing.</p>
    </div>
  );
}
