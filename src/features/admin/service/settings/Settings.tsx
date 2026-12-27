'use client';

import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@/components/ui';
import { session } from '../api';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { useAdmin } from '../session';
import { useAction } from '../../use-resource';
import styles from './Settings.module.css';

export function Settings() {
  return (
    <>
      <PageHead title="Settings" lead="Your own account on this dashboard." />
      <div className={styles.panels}>
        <Profile />
        <Password />
      </div>
    </>
  );
}

function Profile() {
  const { admin, setAdmin } = useAdmin();
  const { busy, error, run, fieldError } = useAction();
  const [saved, setSaved] = useState(false);
  if (!admin) return null;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const names = { first_name: String(form.get('first_name')).trim(), last_name: String(form.get('last_name')).trim() };
    setSaved(false);
    void run(async () => setAdmin(await session.rename(names))).then(setSaved);
  };
  return (
    <section className={styles.panel} aria-labelledby="profile-title">
      <h2 id="profile-title">Your name</h2>
      <form onSubmit={submit}>
        <TextField
          label="First name"
          name="first_name"
          defaultValue={admin.first_name}
          required
          maxLength={60}
          autoComplete="given-name"
          error={fieldError('first_name')}
        />
        <TextField
          label="Last name"
          name="last_name"
          defaultValue={admin.last_name}
          required
          maxLength={60}
          autoComplete="family-name"
          error={fieldError('last_name')}
        />
        <TextField label="Email" value={admin.email} readOnly hint="This cannot be changed here." />
        {error && error.fields.length === 0 && <Failed error={error} />}
        {saved && <Notice tone="good">Saved.</Notice>}
        <Button type="submit" disabled={busy}>
          Save name
        </Button>
      </form>
    </section>
  );
}

function Password() {
  const { busy, error, run, fieldError } = useAction();
  const [saved, setSaved] = useState(false);
  const [mismatch, setMismatch] = useState(false);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const value = (name: string) => String(values.get(name) ?? '');
    setSaved(false);
    const differ = value('new_password') !== value('confirm_new_password');
    setMismatch(differ);
    if (differ) return;
    void run(() =>
      session.changePassword({
        current_password: value('current_password'),
        new_password: value('new_password'),
        confirm_new_password: value('confirm_new_password'),
      }),
    ).then((done) => {
      setSaved(done);
      if (done) form.reset();
    });
  };
  return (
    <section className={styles.panel} aria-labelledby="password-title">
      <h2 id="password-title">Password</h2>
      <form onSubmit={submit}>
        <TextField label="Current password" name="current_password" type="password" required autoComplete="current-password" />
        <TextField
          label="New password"
          name="new_password"
          type="password"
          required
          minLength={10}
          maxLength={72}
          autoComplete="new-password"
          hint="10 to 72 characters."
          error={fieldError('new_password')}
        />
        <TextField
          label="New password again"
          name="confirm_new_password"
          type="password"
          required
          autoComplete="new-password"
          error={mismatch ? 'The two new passwords are different.' : undefined}
        />
        {error && error.fields.length === 0 && <Failed error={error} />}
        {saved && <Notice tone="good">Your password is changed.</Notice>}
        <Button type="submit" disabled={busy}>
          Change password
        </Button>
      </form>
    </section>
  );
}
