import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@/components/ui';
import type { ProfileInput } from '@/domain/shop/contract';
import { NIGERIAN_STATES } from '@/domain/shop/states';
import styles from './AccountPanel.module.css';
import { auth } from './client';
import { useAuth } from './store';
import type { Account, AuthFailure } from './types';

/** The name, phone and address that fill in the checkout. */
export function ProfileForm({ account }: { account: Account }) {
  const enter = useAuth((s) => s.enter);
  const [failures, setFailures] = useState<readonly AuthFailure[]>([]);
  const [state, setState] = useState<'still' | 'busy' | 'saved'>('still');
  const { address } = account;
  const errorFor = (field: string) => failures.find((f) => f.field === field)?.text;
  const general = failures.find((f) => f.field === null || f.field === 'address');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    // An address is all or nothing. Half of one cannot be delivered to.
    const given = ['street', 'city', 'state'].some((f) => value(f) !== '');
    const profile = {
      name: value('name'),
      phone: value('phone'),
      address: given ? { street: value('street'), city: value('city'), state: value('state') } : null,
    } as ProfileInput;
    setState('busy');
    const result = await enter(auth.saveProfile(profile));
    setFailures(result.ok ? [] : result.failures);
    setState(result.ok ? 'saved' : 'still');
  };

  return (
    <form className={styles.profile} onSubmit={(e) => void submit(e)} onChange={() => setState('still')} noValidate>
      <TextField label="Name" name="name" autoComplete="name" defaultValue={account.name} error={errorFor('name')} />
      <TextField
        label="Phone"
        name="phone"
        type="tel"
        autoComplete="tel"
        defaultValue={account.phone}
        placeholder="0803 123 4567"
        error={errorFor('phone')}
      />
      <TextField
        label="Street address"
        name="street"
        autoComplete="street-address"
        defaultValue={address?.street}
        error={errorFor('address.street')}
      />
      <TextField
        label="Town or city"
        name="city"
        autoComplete="address-level2"
        defaultValue={address?.city}
        error={errorFor('address.city')}
      />
      <div className={styles.state}>
        <label htmlFor="profile-state">State</label>
        <select id="profile-state" name="state" autoComplete="address-level1" defaultValue={address?.state ?? ''}>
          <option value="">Choose a state</option>
          {NIGERIAN_STATES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {errorFor('address.state') && <p role="alert">{errorFor('address.state')}</p>}
      </div>
      <div className={styles.save}>
        <Button type="submit" disabled={state === 'busy'}>
          {state === 'busy' ? 'Saving…' : 'Save'}
        </Button>
        <p role="status">{state === 'saved' ? 'Saved.' : general?.text}</p>
      </div>
    </form>
  );
}
