import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, TextField } from '@/components/ui';
import styles from './AccountPanel.module.css';
import { useAuth } from './store';

/** Deletes the account. Asks for the password, because it cannot be undone. */
export function LeaveForm() {
  const router = useRouter();
  const leave = useAuth((s) => s.leave);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    const failure = await leave(String(new FormData(event.currentTarget).get('password') ?? ''));
    setBusy(false);
    if (failure) setProblem(failure.text);
    else router.push('/');
  };

  if (!asking)
    return (
      <Button tone="secondary" size="small" onClick={() => setAsking(true)}>
        Delete my account
      </Button>
    );
  return (
    <form className={styles.leave} onSubmit={(e) => void submit(e)} noValidate>
      <TextField
        label="Your password"
        name="password"
        type="password"
        autoComplete="current-password"
        error={problem ?? undefined}
        onChange={() => setProblem(null)}
      />
      <div className={styles.actions}>
        <Button type="submit" size="small" disabled={busy}>
          {busy ? 'Deleting…' : 'Delete it for good'}
        </Button>
        <Button tone="secondary" size="small" onClick={() => setAsking(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}
