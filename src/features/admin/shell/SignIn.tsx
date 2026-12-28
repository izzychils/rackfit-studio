import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Wordmark } from '@/components/layout/Wordmark';
import { Button, Switch, TextField } from '@/components/ui';
import { Failed, Notice } from '../parts/Notice';
import { useAdmin } from '../session';
import { useAction } from '../use-resource';
import styles from './SignIn.module.css';

export function SignIn() {
  const { signIn, note } = useAdmin();
  const { busy, error, run, fieldError } = useAction();
  const [stay, setStay] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(() => signIn(String(form.get('email')).trim(), String(form.get('password')), stay));
  };

  return (
    <main className={styles.page} id="content">
      <div className={styles.card}>
        <Wordmark />
        <div>
          <h1 className="display">Dashboard</h1>
          <p>For the people who run the shop. An account made for shopping does not open it.</p>
        </div>
        {note && !error && <Notice>{note}</Notice>}
        {error && <Failed error={error} />}
        <form onSubmit={submit}>
          <TextField
            label="Work email"
            name="email"
            type="email"
            icon="mail"
            autoComplete="username"
            required
            error={fieldError('email')}
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            icon="lock"
            autoComplete="current-password"
            required
            error={fieldError('password')}
          />
          <Switch checked={stay} onChange={setStay}>
            Keep me signed in on this computer
          </Switch>
          <Button type="submit" size="large" block disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
        <p className={styles.small}>
          Forgot your password? A super admin can add you again with a new one. Not on the team?{' '}
          <Link href="/for-shops">See what the dashboard does</Link>.
        </p>
      </div>
    </main>
  );
}
