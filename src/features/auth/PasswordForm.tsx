import { useRef, useState, type FormEvent } from 'react';
import { TextField } from '@/components/ui';
import { changePasswordSchema } from '@/domain/shop/account';
import { isClean, mistakesIn } from '@/lib/form';
import styles from './AccountPanel.module.css';
import { authApi } from './client';
import { Save } from './ProfileForm';
import { useSend } from './use-send';

/** Other devices have to sign in again afterwards. */
export function PasswordForm() {
  const { mistakes, setMistakes, busy, send } = useSend();
  const [saved, setSaved] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const found = mistakesIn(changePasswordSchema, values);
    if (!isClean(found)) return setMistakes(found);
    const done = await send(() => authApi.changePassword(changePasswordSchema.parse(values)));
    setSaved(done);
    if (done) form.current?.reset();
  };

  return (
    <form ref={form} className={styles.profile} onSubmit={(e) => void submit(e)} onChange={() => setSaved(false)} noValidate>
      <TextField
        label="Password you use now"
        name="current_password"
        type="password"
        autoComplete="current-password"
        error={mistakes['current_password']}
      />
      <TextField
        label="New password"
        name="new_password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters"
        error={mistakes['new_password']}
      />
      <Save busy={busy} saved={saved} problem={mistakes['form']}>
        Change password
      </Save>
    </form>
  );
}
