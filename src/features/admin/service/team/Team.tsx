'use client';

import { useState, type FormEvent } from 'react';
import { Badge, Button, Skeleton, Switch, TextField } from '@/components/ui';
import { team, type Admin } from '../api';
import { Confirm } from '../../parts/Confirm';
import { formatMoment } from '../../parts/format';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { useAdmin } from '../session';
import { useAction, useResource } from '../../use-resource';
import styles from './Team.module.css';

export function Team() {
  const me = useAdmin((s) => s.admin);
  if (!me?.is_super_admin)
    return (
      <>
        <PageHead title="Team" />
        <Notice>Only super admins can see and change the team. Ask one of them if someone needs access.</Notice>
      </>
    );
  return <TeamList me={me} />;
}

function TeamList({ me }: { me: Admin }) {
  const { data, error, reload } = useResource('team', team.list);
  return (
    <>
      <PageHead title="Team" lead="Everyone who can open this dashboard. Turning someone off signs them out at once." />
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={240} />}
      {data && (
        <ul className={styles.people}>
          {data.admins.map((admin) => (
            <Person key={admin.id} admin={admin} mine={admin.id === me.id} onChange={reload} />
          ))}
        </ul>
      )}
      <AddPerson onAdded={reload} />
    </>
  );
}

function Person({ admin, mine, onChange }: { admin: Admin; mine: boolean; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const [asking, setAsking] = useState(false);
  const name = `${admin.first_name} ${admin.last_name}`;
  const set = (active: boolean) =>
    void run(() => team.setActive(admin.id, active)).then((done) => {
      setAsking(false);
      if (done) onChange();
    });
  return (
    <li data-off={!admin.is_active}>
      <span className={styles.face} aria-hidden>
        {admin.first_name[0]}
      </span>
      <div>
        <strong>
          {name}
          {mine && ' (you)'}
        </strong>
        <p>{admin.email}</p>
      </div>
      <p className={styles.seen}>{admin.last_login ? `Last here ${formatMoment(admin.last_login)}` : 'Has not signed in yet'}</p>
      <div className={styles.badges}>
        {admin.is_super_admin && <Badge tone="accent">Super admin</Badge>}
        {!admin.is_active && <Badge>Turned off</Badge>}
      </div>
      {!mine && (
        <Button tone="secondary" size="small" disabled={busy} onClick={() => (admin.is_active ? setAsking(true) : set(true))}>
          {admin.is_active ? 'Turn off' : 'Turn on'}
          <span className="sr-only"> access for {name}</span>
        </Button>
      )}
      {error && <Failed error={error} />}
      {asking && (
        <Confirm
          title={`Turn off ${name}?`}
          action="Turn off"
          busy={busy}
          onClose={() => setAsking(false)}
          onConfirm={() => set(false)}
        >
          <p>They are signed out at once and cannot come back until you turn them on again.</p>
        </Confirm>
      )}
    </li>
  );
}

function AddPerson({ onAdded }: { onAdded: () => void }) {
  const { busy, error, run, fieldError } = useAction();
  const [boss, setBoss] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const value = (name: string) => String(new FormData(form).get(name) ?? '').trim();
    setAdded(null);
    void run(() =>
      team.add({
        first_name: value('first_name'),
        last_name: value('last_name'),
        email: value('email'),
        password: String(new FormData(form).get('password') ?? ''),
        is_super_admin: boss,
      }),
    ).then((done) => {
      if (!done) return;
      setAdded(value('email'));
      form.reset();
      setBoss(false);
      onAdded();
    });
  };
  return (
    <section className={styles.panel} aria-labelledby="add-title">
      <h2 id="add-title">Add someone</h2>
      <form onSubmit={submit}>
        <TextField
          label="First name"
          name="first_name"
          required
          maxLength={60}
          autoComplete="off"
          error={fieldError('first_name')}
        />
        <TextField
          label="Last name"
          name="last_name"
          required
          maxLength={60}
          autoComplete="off"
          error={fieldError('last_name')}
        />
        <TextField label="Email" name="email" type="email" required autoComplete="off" error={fieldError('email')} />
        <TextField
          label="First password"
          name="password"
          type="password"
          required
          minLength={10}
          maxLength={72}
          autoComplete="new-password"
          hint="At least 10 characters. Ask them to change it."
          error={fieldError('password')}
        />
        <Switch checked={boss} onChange={setBoss}>
          Super admin: can also manage the team
        </Switch>
        <Button type="submit" icon="plus" disabled={busy}>
          {busy ? 'Adding…' : 'Add to the team'}
        </Button>
      </form>
      {error && error.fields.length === 0 && <Failed error={error} />}
      {added && <Notice tone="good">{added} can sign in now. No email was sent, so tell them yourself.</Notice>}
    </section>
  );
}
