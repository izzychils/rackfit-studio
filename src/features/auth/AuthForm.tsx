'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@/components/ui';
import styles from './AuthForm.module.css';
import { auth } from './client';
import { AUTH_MESSAGE } from './messages';
import { useAuth } from './store';
import type { AuthFailure, AuthResult } from './types';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter();
  const enter = useAuth((s) => s.enter);
  const [failure, setFailure] = useState<AuthFailure | null>(null);
  const [busy, setBusy] = useState(false);
  const joining = mode === 'sign-up';

  const attempt = async (request: Promise<AuthResult>, next: string) => {
    setBusy(true);
    const result = await enter(request);
    setBusy(false);
    if (result.ok) router.push(next);
    else setFailure(result.reason);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '');
    const credentials = { email: value('email'), password: value('password') };
    void attempt(joining ? auth.signUp({ ...credentials, name: value('name') }) : auth.signIn(credentials), '/account');
  };
  const message = failure && AUTH_MESSAGE[failure];
  const errorFor = (field: 'name' | 'email' | 'password') => (message?.field === field ? message.text : undefined);

  return (
    <div className={styles.panel}>
      <div className={styles.intro}>
        <h1 className="display">{joining ? 'Make yourself a rail' : 'Good to see you'}</h1>
        <p>{joining ? 'An account keeps your saved looks in one place.' : 'Sign in to pick up where you left off.'}</p>
      </div>
      {auth.demo && (
        <p className={styles.demo}>
          <strong>Accounts are a demo for now.</strong> Any email and password will do. Please do not use a real password.
        </p>
      )}
      <form className={styles.form} onSubmit={submit} noValidate>
        {joining && <TextField label="Name" name="name" icon="user" autoComplete="off" error={errorFor('name')} />}
        <TextField
          label="Email"
          name="email"
          type="email"
          icon="mail"
          autoComplete="off"
          placeholder="ada@example.com"
          error={errorFor('email')}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          icon="lock"
          autoComplete="off"
          hint="At least 8 characters"
          error={errorFor('password')}
        />
        {message && !message.field && (
          <p role="alert" className={styles.alert}>
            {message.text}
          </p>
        )}
        <Button type="submit" size="large" block disabled={busy}>
          {joining ? 'Create account' : 'Sign in'}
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
