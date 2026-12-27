'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@/components/ui';
import styles from './AuthForm.module.css';
import { auth } from './client';
import { useAccount, useAuth } from './store';
import { TemporaryNote } from './TemporaryNote';
import type { AuthFailure, AuthResult } from './types';

/** Only ever a page of this site, whatever the address says. */
const safePath = (path: string | null) => (path && /^\/[a-z][\w/?=&%.-]*$/i.test(path) ? path : null);

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter();
  const enter = useAuth((s) => s.enter);
  useAccount();
  const [failures, setFailures] = useState<readonly AuthFailure[]>([]);
  const [busy, setBusy] = useState(false);
  const joining = mode === 'sign-up';

  const attempt = async (request: Promise<AuthResult>, next: string) => {
    setBusy(true);
    const result = await enter(request);
    setBusy(false);
    if (result.ok) router.push(safePath(new URLSearchParams(window.location.search).get('next')) ?? next);
    else setFailures(result.failures);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '');
    const credentials = { email: value('email'), password: value('password') };
    void attempt(joining ? auth.signUp({ ...credentials, name: value('name') }) : auth.signIn(credentials), '/account');
  };
  const errorFor = (field: 'name' | 'email' | 'password') => failures.find((f) => f.field === field)?.text;
  const general = failures.find((f) => f.field === null);

  return (
    <div className={styles.panel}>
      <div className={styles.intro}>
        <h1 className="display">{joining ? 'Make yourself a rail' : 'Good to see you'}</h1>
        <p>
          {joining
            ? 'An account keeps your outfit, your cart and your orders in one place.'
            : 'Sign in to pick up where you left off.'}
        </p>
      </div>
      <TemporaryNote />
      <form className={styles.form} onSubmit={submit} noValidate>
        {joining && <TextField label="Name" name="name" icon="user" autoComplete="name" error={errorFor('name')} />}
        <TextField
          label="Email"
          name="email"
          type="email"
          icon="mail"
          autoComplete="email"
          placeholder="ada@example.com"
          error={errorFor('email')}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          icon="lock"
          autoComplete={joining ? 'new-password' : 'current-password'}
          hint={joining ? 'At least 8 characters' : undefined}
          error={errorFor('password')}
        />
        {general && (
          <p role="alert" className={styles.alert}>
            {general.text}
          </p>
        )}
        <Button type="submit" size="large" block disabled={busy}>
          {busy ? 'One moment…' : joining ? 'Create account' : 'Sign in'}
        </Button>
      </form>
      <div className={styles.or}>
        <span>or</span>
      </div>
      <Button
        tone="secondary"
        size="large"
        block
        trailing="arrow"
        disabled={busy}
        onClick={() => void attempt(auth.continueAsGuest(), '/studio')}
      >
        Continue as a guest
      </Button>
      <p className={styles.other}>
        {joining ? 'Already have an account? ' : 'New here? '}
        <Link href={joining ? '/sign-in' : '/sign-up'}>{joining ? 'Sign in' : 'Create an account'}</Link>
      </p>
    </div>
  );
}
