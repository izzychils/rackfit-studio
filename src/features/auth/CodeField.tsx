import { useEffect, useState } from 'react';
import { Button, TextField } from '@/components/ui';
import { messageOf } from '@/lib/api';
import styles from './AuthForm.module.css';
import { authApi } from './client';

/** The API sends one code a minute at most. */
const WAIT_SECONDS = 60;

interface CodeFieldProps {
  email: string;
  error: string | undefined;
  /** How another code is asked for. */
  sendAgain?: (email: string) => Promise<unknown>;
}

/** The six digits from the email, and a way to get them again. */
export function CodeField({ email, error, sendAgain = authApi.sendCode }: CodeFieldProps) {
  const [wait, setWait] = useState(WAIT_SECONDS);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const again = async () => {
    setWait(WAIT_SECONDS);
    setNote('');
    try {
      await sendAgain(email);
      setNote('Another code is on its way. Only the newest one works.');
    } catch (reason) {
      setNote(messageOf(reason));
    }
  };
  return (
    <>
      <TextField
        label="Six-digit code"
        name="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        hint="It lasts 10 minutes"
        error={error}
      />
      <div className={styles.again}>
        <Button tone="ghost" size="small" disabled={wait > 0} onClick={() => void again()}>
          {wait > 0 ? `Send again in ${wait} s` : 'Send the code again'}
        </Button>
        <p role="status">{note}</p>
      </div>
    </>
  );
}
