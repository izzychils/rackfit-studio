'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { TextField } from '@/components/ui';
import { loginSchema, registerSchema } from '@/domain/shop/account';
import { ComesWithYou } from '@/features/cart/ComesWithYou';
import { isClean, mistakesIn } from '@/lib/form';
import styles from './AuthForm.module.css';
import { authApi } from './client';
import { AuthPanel, Finish } from './parts';
import { useAuth } from './store';
import { useSend } from './use-send';
import { waitingEmail } from './waiting-email';
import { keepingNext, nextPath } from './way-back';
import { StillGoing } from './WayIn';

/** Signing in and signing up. A new account has to enter the code from its email next. */
export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter();
  const enter = useAuth((s) => s.enter);
  const { mistakes, setMistakes, busy, slow, send } = useSend();
  const joining = mode === 'sign-up';
  const other = joining ? '/sign-in' : '/sign-up';

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const found = mistakesIn(joining ? registerSchema : loginSchema, form);
    if (!isClean(found)) return setMistakes(found);
    await send(async () => {
      const toCode = () => {
        waitingEmail.write(form['email']!.trim().toLowerCase());
        router.push(keepingNext('/confirm-email'));
      };
      if (joining) {
        await authApi.register(registerSchema.parse(form));
        return toCode();
      }
      const account = await authApi.signIn(loginSchema.parse(form));
      if (account) {
        enter(account);
        return router.push(nextPath('/account'));
      }
      // The code page can send another one, so a refusal here does not matter.
      await authApi.sendCode(loginSchema.parse(form).email).catch(() => undefined);
      toCode();
    });
  };

  return (
    <AuthPanel
      title={joining ? 'Make yourself a rail' : 'Good to see you'}
      lead={
        <>
          {joining
            ? 'An account keeps your cart, your orders, your saved pieces and your designs in one place.'
            : 'Sign in to pick up where you left off.'}
          <ComesWithYou />
        </>
      }
    >
      <form className={styles.form} onSubmit={(e) => void submit(e)} noValidate>
        {joining && <TextField label="Name" name="name" icon="user" autoComplete="name" error={mistakes['name']} />}
        <TextField
          label="Email"
          name="email"
          type="email"
          icon="mail"
          autoComplete="email"
          placeholder="ada@example.com"
          error={mistakes['email']}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          icon="lock"
          autoComplete={joining ? 'new-password' : 'current-password'}
          hint={joining ? 'At least 8 characters' : undefined}
          error={mistakes['password']}
        />
        <Finish busy={busy} slow={slow} problem={mistakes['form']}>
          {joining ? 'Create account' : 'Sign in'}
        </Finish>
      </form>
      <p className={styles.other}>
        {joining ? 'Already have an account? ' : 'New here? '}
        <StillGoing to={other}>{(href) => <Link href={href}>{joining ? 'Sign in' : 'Create an account'}</Link>}</StillGoing>
      </p>
      {!joining && (
        <p className={styles.other}>
          <Link href="/forgot-password">Forgotten your password?</Link>
        </p>
      )}
      <p className={styles.other}>
        Just looking? <Link href="/studio">The studio works without an account</Link>
      </p>
    </AuthPanel>
  );
}
