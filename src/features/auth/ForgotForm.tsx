'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ButtonLink, TextField } from '@/components/ui';
import { confirmSchema, forgotSchema, newPasswordSchema } from '@/domain/shop/account';
import { ApiFailure } from '@/lib/api';
import { isClean, mistakesIn } from '@/lib/form';
import styles from './AuthForm.module.css';
import { authApi } from './client';
import { CodeField } from './CodeField';
import { AuthPanel, Finish } from './parts';
import { useSend } from './use-send';

type Step = { at: 'email' } | { at: 'code' } | { at: 'password'; token: string } | { at: 'done' };

const WORDS = {
  email: { title: 'Forgotten it?', lead: 'Tell us your email and we will send a code to set a new password.' },
  code: { title: 'Check your email', lead: 'If there is an account with that address, a code is on its way to it.' },
  password: { title: 'A new password', lead: 'Every device signs in again with this one.' },
  done: { title: 'That is changed', lead: 'Sign in with your new password.' },
} as const;

/** Email, then the code, then a new password. Nothing says whether an account exists. */
export function ForgotForm() {
  const { mistakes, setMistakes, busy, slow, send } = useSend();
  const [step, setStep] = useState<Step>({ at: 'email' });
  const [email, setEmail] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = { email, ...Object.fromEntries(new FormData(event.currentTarget)) };
    const schema = step.at === 'email' ? forgotSchema : step.at === 'code' ? confirmSchema : newPasswordSchema;
    const found = mistakesIn(schema, form);
    if (!isClean(found)) return setMistakes(found);
    await send(async () => {
      if (step.at === 'email') {
        const { email: to } = forgotSchema.parse(form);
        await authApi.forgot(to);
        setEmail(to);
        setStep({ at: 'code' });
      } else if (step.at === 'code') {
        setStep({ at: 'password', token: await authApi.confirmReset(confirmSchema.parse(form)) });
      } else if (step.at === 'password') {
        try {
          await authApi.resetPassword({ reset_token: step.token, ...newPasswordSchema.parse(form) });
          setStep({ at: 'done' });
        } catch (error) {
          if (error instanceof ApiFailure && error.code === 'RESET_EXPIRED') setStep({ at: 'email' });
          throw error;
        }
      }
    });
  };

  return (
    <AuthPanel {...WORDS[step.at]}>
      {step.at === 'done' ? (
        <ButtonLink href="/sign-in" size="large" block>
          Sign in
        </ButtonLink>
      ) : (
        // A new form for every step, so nothing typed in one is left in the next.
        <form key={step.at} className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
          {step.at === 'email' && (
            <TextField label="Email" name="email" type="email" icon="mail" autoComplete="email" error={mistakes['email']} />
          )}
          {step.at === 'code' && <CodeField email={email} error={mistakes['otp']} sendAgain={authApi.forgot} />}
          {step.at === 'password' && (
            <TextField
              label="New password"
              name="new_password"
              type="password"
              icon="lock"
              autoComplete="new-password"
              hint="At least 8 characters"
              error={mistakes['new_password']}
            />
          )}
          <Finish busy={busy} slow={slow} problem={mistakes['form']}>
            {step.at === 'email' ? 'Send me a code' : step.at === 'code' ? 'Check the code' : 'Save the new password'}
          </Finish>
        </form>
      )}
      <p className={styles.other}>
        Remembered it? <Link href="/sign-in">Sign in</Link>
      </p>
    </AuthPanel>
  );
}
