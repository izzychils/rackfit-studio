import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@/components/ui';
import { profileSchema, type Account } from '@/domain/shop/account';
import { isClean, mistakesIn } from '@/lib/form';
import styles from './AccountPanel.module.css';
import { AddressFields, addressIn } from './AddressFields';
import { authApi } from './client';
import { useAuth } from './store';
import { useSend } from './use-send';

/** The names and phone, saved on their own. */
export function ProfileForm({ account }: { account: Account }) {
  const enter = useAuth((s) => s.enter);
  const { mistakes, setMistakes, busy, send } = useSend();
  const [saved, setSaved] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const schema = profileSchema.pick({ name: true, display_name: true, phone: true });
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const found = mistakesIn(schema, form);
    if (!isClean(found)) return setMistakes(found);
    setSaved(await send(async () => enter(await authApi.saveProfile(schema.parse(form)))));
  };

  return (
    <form className={styles.profile} onSubmit={(e) => void submit(e)} onChange={() => setSaved(false)} noValidate>
      <TextField label="Name" name="name" autoComplete="name" defaultValue={account.name} error={mistakes['name']} />
      <TextField
        label="Name on your designs"
        name="display_name"
        autoComplete="nickname"
        defaultValue={account.displayName}
        hint="Shown beside designs you publish. Your first name if you leave it empty"
        error={mistakes['display_name']}
      />
      <TextField
        label="Phone"
        name="phone"
        type="tel"
        autoComplete="tel"
        defaultValue={account.phone}
        placeholder="0803 123 4567"
        error={mistakes['phone']}
      />
      <Save busy={busy} saved={saved} problem={mistakes['form']} />
    </form>
  );
}

/** The address the checkout starts with. */
export function AddressForm({ account }: { account: Account }) {
  const enter = useAuth((s) => s.enter);
  const { mistakes, setMistakes, busy, send } = useSend();
  const [saved, setSaved] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = addressIn(event.currentTarget);
    // All boxes empty means "forget my address". Half of one cannot be delivered to.
    const address = form.street || form.city || form.state ? form : null;
    const schema = profileSchema.shape.default_address;
    const found = mistakesIn(schema, address);
    if (!isClean(found)) return setMistakes(found);
    setSaved(await send(async () => enter(await authApi.saveProfile({ default_address: schema.parse(address) }))));
  };

  return (
    <form className={styles.address} onSubmit={(e) => void submit(e)} onChange={() => setSaved(false)} noValidate>
      <AddressFields start={account.address ?? { name: account.name, phone: account.phone }} mistakes={mistakes} />
      <Save busy={busy} saved={saved} problem={mistakes['form']} />
    </form>
  );
}

export function Save({
  busy,
  saved,
  problem,
  children = 'Save',
}: {
  busy: boolean;
  saved: boolean;
  problem: string | undefined;
  children?: string;
}) {
  return (
    <div className={styles.save}>
      <Button type="submit" disabled={busy}>
        {busy ? 'Saving…' : children}
      </Button>
      <p role="status">{problem ?? (saved ? 'Saved.' : '')}</p>
    </div>
  );
}
