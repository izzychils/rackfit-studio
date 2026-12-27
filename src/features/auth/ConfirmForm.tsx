'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Skeleton, TextField } from '@/components/ui';
import { confirmSchema } from '@/domain/shop/account';
import { useMounted } from '@/hooks/use-mounted';
import { isClean, mistakesIn } from '@/lib/form';
import styles from './AuthForm.module.css';
import { authApi } from './client';
import { CodeField } from './CodeField';
import { AuthPanel, Finish } from './parts';
import { useAuth } from './store';
import { useSend } from './use-send';
import { waitingEmail } from './waiting-email';
import { nextPath } from './way-back';

export function ConfirmForm() {
  // Whose code it is only this browser knows, so there is nothing to draw before it is here.
  return useMounted() ? <Code /> : <Skeleton height={320} />;
}

/** The step between making an account and using it. */
function Code() {
  const router = useRouter();
  const enter = useAuth((s) => s.enter);
  const { mistakes, setMistakes, busy, slow, send } = useSend();
  const [known] = useState(() => waitingEmail.read());
  const [email, setEmail] = useState(known);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = { email, otp: String(new FormData(event.currentTarget).get('otp') ?? '') };
    const found = mistakesIn(confirmSchema, form);
    if (!isClean(found)) return setMistakes(found);
    await send(async () => {
      enter(await authApi.confirm(confirmSchema.parse(form)));
      waitingEmail.clear();
      router.push(nextPath('/account'));
    });
  };

  return (
    <AuthPanel
      title="Check your email"
      lead={known ? `We sent a code to ${known}. Enter it to finish.` : 'Enter the code we sent, and the address it went to.'}
    >
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        {!known && (
          <TextField
            label="Email"
            name="email"
            type="email"
            icon="mail"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
            error={mistakes['email']}
          />
        )}
        <CodeField email={email} error={mistakes['otp']} />
        <Finish busy={busy} slow={slow} problem={mistakes['form']}>
          Confirm and sign in
        </Finish>
      </form>
    </AuthPanel>
  );
}
