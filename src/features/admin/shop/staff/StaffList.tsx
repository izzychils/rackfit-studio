'use client';

import { useState, type FormEvent } from 'react';
import { Badge, Button, Select, Skeleton, TextField } from '@/components/ui';
import type { StaffMember } from '@/domain/shop/contract';
import { ROLE_INFO, ROLES, type Role } from '@/domain/shop/roles';
import { Confirm } from '../../parts/Confirm';
import { formatMoment } from '../../parts/format';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import styles from '../../parts/Table.module.css';
import { useAction, useResource } from '../../use-resource';
import { staffApi } from '../api';

const OPTIONS = ROLES.map((value) => ({ value, label: ROLE_INFO[value].label }));

export function StaffList() {
  const { data, error, reload } = useResource('staff', staffApi.list);
  return (
    <>
      <PageHead title="Staff" lead="Who can open this dashboard, and what each of them may do. A change works at once." />
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={240} />}
      {data && (
        <div className={styles.wrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Since</th>
                <th scope="col">Role</th>
                <th scope="col">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((m) => (
                <Member key={m.userId} member={m} onChange={reload} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AddMember onAdded={reload} />
      <Panel title="What each role may do">
        <dl className={panel.columns}>
          {ROLES.map((r) => (
            <div key={r}>
              <dt>
                <strong>{ROLE_INFO[r].label}</strong>
              </dt>
              <dd className={panel.quiet}>{ROLE_INFO[r].about}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </>
  );
}

function Member({ member, onChange }: { member: StaffMember; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const [asking, setAsking] = useState(false);
  const change = (work: () => Promise<unknown>) =>
    void run(work).then((done) => {
      setAsking(false);
      if (done) onChange();
    });
  return (
    <tr aria-busy={busy}>
      <th scope="row">
        <span>
          {member.name} {member.you && <Badge tone="accent">You</Badge>}
          <small>{member.email}</small>
          {error && <Failed error={error} />}
        </span>
      </th>
      <td data-label="Since">{formatMoment(member.since)}</td>
      <td data-label="Role">
        <Select
          label={`Role of ${member.name}`}
          value={member.role}
          options={OPTIONS}
          onChange={(role) => change(() => staffApi.change(member.userId, role))}
          quiet
        />
      </td>
      <td data-end>
        <Button size="small" tone="secondary" disabled={busy} onClick={() => setAsking(true)}>
          Remove<span className="sr-only"> {member.name}</span>
        </Button>
        {asking && (
          <Confirm
            title={`Remove ${member.name}?`}
            action="Remove"
            busy={busy}
            onClose={() => setAsking(false)}
            onConfirm={() => change(() => staffApi.remove(member.userId))}
          >
            <p>They lose the dashboard at once. Their shop account stays, and so does everything they did in the audit.</p>
          </Confirm>
        )}
      </td>
    </tr>
  );
}

function AddMember({ onAdded }: { onAdded: () => void }) {
  const { busy, error, run, fieldError } = useAction();
  const [role, setRole] = useState<Role>('editor');
  const [added, setAdded] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get('email')).trim();
    setAdded(null);
    void run(() => staffApi.add({ email, role })).then((done) => {
      if (!done) return;
      form.reset();
      setAdded(email);
      onAdded();
    });
  };
  return (
    <Panel title="Add someone" lead="They need an account in the shop first. Ask them to sign up, then add the same email here.">
      <form onSubmit={submit} className={panel.columns} noValidate>
        <TextField label="Email of their account" name="email" type="email" autoComplete="off" error={fieldError('email')} />
        <div className={panel.stack}>
          <Select label="Role" value={role} options={OPTIONS} onChange={setRole} />
          <p className={panel.quiet}>{ROLE_INFO[role].about}</p>
        </div>
        <Button type="submit" icon="plus" disabled={busy}>
          {busy ? 'Adding…' : 'Add them'}
        </Button>
      </form>
      {error && error.fields.length === 0 && <Failed error={error} />}
      {added && <Notice tone="good">{added} can open the dashboard now. No email was sent, so tell them yourself.</Notice>}
    </Panel>
  );
}
