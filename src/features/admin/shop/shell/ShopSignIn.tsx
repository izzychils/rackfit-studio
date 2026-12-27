import { useState, type FormEvent } from 'react';
import { Wordmark } from '@/components/layout/Wordmark';
import { Button, TextField } from '@/components/ui';
import type { StaffSession } from '@/domain/shop/contract';
import { ROLE_INFO, ROLES, type Role } from '@/domain/shop/roles';
import { Failed, Notice } from '../../parts/Notice';
import { useAction } from '../../use-resource';
import { useStaff } from '../session';
import styles from './ShopSignIn.module.css';

/** Staff use the same accounts as shoppers. A role is what opens this door. */
export function ShopSignIn({ session }: { session: StaffSession }) {
  const { account, demo, setup } = session;
  return (
    <main className={styles.page} id="content">
      <div className={styles.card}>
        <Wordmark />
        <div>
          <h1 className="display">Dashboard</h1>
          <p>For the people who run the shop. Shoppers never need this page.</p>
        </div>
        {demo && <DemoDoor />}
        {account && !account.demo ? <NoRole email={account.email} setup={setup} /> : <SignInForm setup={setup} />}
      </div>
    </main>
  );
}

function DemoDoor() {
  const { busy, error, run } = useAction();
  const tryRole = useStaff((s) => s.tryRole);
  return (
    <section className={styles.demo} aria-labelledby="demo-title">
      <h2 id="demo-title">Look around first</h2>
      <p>This shop is a demo without a lasting database, so anyone can see its dashboard. Choose who to be.</p>
      <ul>
        {ROLES.map((role: Role) => (
          <li key={role}>
            <button type="button" disabled={busy} onClick={() => void run(() => tryRole(role))}>
              <strong>{ROLE_INFO[role].label}</strong>
              <span>{ROLE_INFO[role].about}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && <Failed error={error} />}
    </section>
  );
}

function SignInForm({ setup }: { setup: boolean }) {
  const { busy, error, run, fieldError } = useAction();
  const signIn = useStaff((s) => s.signIn);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(() => signIn({ email: String(form.get('email')), password: String(form.get('password')) }));
  };
  return (
    <form onSubmit={submit} className={styles.form} noValidate>
      <h2>Sign in with your shop account</h2>
      {error && error.fields.length === 0 && <Failed error={error} />}
      <TextField label="Email" name="email" type="email" icon="mail" autoComplete="username" error={fieldError('email')} />
      <TextField
        label="Password"
        name="password"
        type="password"
        icon="lock"
        autoComplete="current-password"
        error={fieldError('password')}
      />
      <Button type="submit" size="large" block disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>
      {setup && (
        <p className={styles.small}>
          Setting this shop up? <a href="/sign-up?next=/admin">Make an account</a>, then come back here with the setup code.
        </p>
      )}
    </form>
  );
}

/** Signed in, but nobody has given this account a role. */
function NoRole({ email, setup }: { email: string; setup: boolean }) {
  const { busy, error, run } = useAction();
  const { claim, signOut } = useStaff();
  const [code, setCode] = useState('');
  return (
    <div className={styles.form}>
      <Notice>
        You are signed in as {email}, which is not a member of staff. {setup ? '' : 'An owner can add you on the Staff page.'}
      </Notice>
      {setup && (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => claim(code));
          }}
        >
          <TextField
            label="Setup code"
            type="password"
            autoComplete="off"
            icon="lock"
            value={code}
            onChange={(e) => setCode(e.currentTarget.value)}
            hint="The ADMIN_SETUP_CODE from the server’s settings. It works once, and makes you the owner."
          />
          <Button type="submit" block disabled={busy || !code}>
            Become the owner
          </Button>
          {error && <Failed error={error} />}
        </form>
      )}
      <Button tone="secondary" block onClick={() => void signOut()}>
        Sign out
      </Button>
    </div>
  );
}
