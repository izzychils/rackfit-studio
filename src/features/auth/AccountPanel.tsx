'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, ButtonLink, Card, Skeleton } from '@/components/ui';
import { BodyKept } from '@/features/fitting/body/BodyKept';
import { useSavedPieces } from '@/features/saved/store';
import { messageOf } from '@/lib/api';
import styles from './AccountPanel.module.css';
import { PasswordForm } from './PasswordForm';
import { AddressForm, ProfileForm } from './ProfileForm';
import { SignInFirst } from './SignInFirst';
import { useAccount, useAuth } from './store';

export function AccountPanel() {
  const router = useRouter();
  const account = useAccount();
  const signOut = useAuth((s) => s.signOut);
  const { pieces } = useSavedPieces();
  const [problem, setProblem] = useState('');
  if (account === undefined) return <Skeleton height={160} />;
  if (!account)
    return (
      <SignInFirst title="You are not signed in">
        You can look around and use the avatar without an account. You need one to buy, save, design or use AI photo try-on.
      </SignInFirst>
    );
  return (
    <div className={styles.panel}>
      <Card className={styles.who!}>
        <span className={styles.face} aria-hidden>
          {account.name[0]}
        </span>
        <div>
          <h2>{account.name}</h2>
          <p>{account.email}</p>
        </div>
        <Button
          tone="secondary"
          size="small"
          onClick={() => {
            signOut().then(
              () => router.push('/'),
              (error: unknown) => setProblem(messageOf(error)),
            );
          }}
        >
          Sign out
        </Button>
        {problem && <p role="alert">{problem}</p>}
      </Card>
      <Card>
        <h2>Orders</h2>
        <p>Pay for one that is waiting, or see where a parcel is.</p>
        <ButtonLink href="/orders" tone="secondary" size="small" trailing="arrow">
          Open your orders
        </ButtonLink>
      </Card>
      <Card>
        <h2>Saved pieces</h2>
        <p>{pieces.length === 0 ? 'None yet.' : `${pieces.length} waiting in your account.`}</p>
        <ButtonLink href="/saved" tone="secondary" size="small" trailing="arrow">
          Open saved
        </ButtonLink>
      </Card>
      <Card>
        <h2>Your designs</h2>
        <p>Tees you drew, finished or not, and the ones you published.</p>
        <ButtonLink href="/my-designs" tone="secondary" size="small" trailing="arrow">
          Open your designs
        </ButtonLink>
      </Card>
      <Card>
        <h2>Your body</h2>
        <BodyKept />
      </Card>
      <section className={styles.block} aria-labelledby="profile-title">
        <h2 id="profile-title">Your details</h2>
        <ProfileForm account={account} />
      </section>
      <section className={styles.block} aria-labelledby="address-title">
        <h2 id="address-title">Where parcels go</h2>
        <p>This fills in the checkout for you.</p>
        <AddressForm account={account} />
      </section>
      <section className={styles.block} aria-labelledby="password-title">
        <h2 id="password-title">Password</h2>
        <p>Your other devices will have to sign in again.</p>
        <PasswordForm />
      </section>
    </div>
  );
}
