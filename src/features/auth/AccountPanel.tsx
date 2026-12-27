'use client';

import { useRouter } from 'next/navigation';
import { Button, ButtonLink, Card, EmptyState, Skeleton } from '@/components/ui';
import { OrderList } from '@/features/orders/OrderList';
import { useSavedPieces } from '@/features/saved/store';
import styles from './AccountPanel.module.css';
import { LeaveForm } from './LeaveForm';
import { ProfileForm } from './ProfileForm';
import { useAccount, useAuth } from './store';
import { TemporaryNote } from './TemporaryNote';

export function AccountPanel() {
  const router = useRouter();
  const account = useAccount();
  const signOut = useAuth((s) => s.signOut);
  const { pieces } = useSavedPieces();
  if (account === undefined) return <Skeleton height={160} />;
  if (!account)
    return (
      <EmptyState icon="user" title="You are not signed in" action={<ButtonLink href="/sign-in">Sign in</ButtonLink>}>
        An account is optional. You can try things on, design and buy without one.
      </EmptyState>
    );
  return (
    <div className={styles.panel}>
      <TemporaryNote />
      <Card className={styles.who!}>
        <span className={styles.face} aria-hidden>
          {account.name[0]}
        </span>
        <div>
          <h2>{account.name}</h2>
          <p>{account.guest ? 'Browsing as a guest' : account.email}</p>
        </div>
        <div className={styles.actions}>
          {account.role && (
            <ButtonLink href="/admin" tone="secondary" size="small">
              Dashboard
            </ButtonLink>
          )}
          <Button
            tone="secondary"
            size="small"
            onClick={() => {
              void signOut().then(() => router.push('/'));
            }}
          >
            {account.guest ? 'Stop being a guest' : 'Sign out'}
          </Button>
        </div>
      </Card>
      {account.guest ? (
        <Card>
          <h2>Want to keep things?</h2>
          <p>An account remembers your outfit, your cart and your orders on every device.</p>
          <ButtonLink href="/sign-up" size="small">
            Create an account
          </ButtonLink>
        </Card>
      ) : (
        <>
          <section className={styles.block} aria-labelledby="orders-title">
            <h2 id="orders-title">Orders</h2>
            <OrderList />
          </section>
          <section className={styles.block} aria-labelledby="profile-title">
            <h2 id="profile-title">Profile</h2>
            <p>These fill in the checkout for you.</p>
            <ProfileForm account={account} />
          </section>
        </>
      )}
      <Card>
        <h2>Saved pieces</h2>
        <p>{pieces.length === 0 ? 'None yet.' : `${pieces.length} waiting in this browser.`}</p>
        <ButtonLink href="/saved" tone="secondary" size="small" trailing="arrow">
          Open saved
        </ButtonLink>
      </Card>
      <Card>
        <h2>Your outfit and body</h2>
        <p>
          {account.guest
            ? 'The outfit and the measurements you set are kept in this browser only.'
            : 'The outfit and the measurements you set in the studio are kept with your account, so they follow you.'}
        </p>
        <ButtonLink href="/studio" tone="secondary" size="small" trailing="arrow">
          Open the studio
        </ButtonLink>
      </Card>
      {!account.guest && !account.demo && (
        <Card>
          <h2>Delete this account</h2>
          <p>
            Your profile, outfit, cart and unused designs are removed straight away. The shop keeps the orders you paid for, as it
            has to.
          </p>
          <LeaveForm />
        </Card>
      )}
    </div>
  );
}
