import type { ReactNode } from 'react';
import { Button } from '@/components/ui';
import { useMounted } from '@/hooks/use-mounted';
import styles from './AuthForm.module.css';

/** The frame every sign-in page shares. */
export function AuthPanel({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.panel}>
      <div className={styles.intro}>
        <h1 className="display">{title}</h1>
        <p>{lead}</p>
      </div>
      {children}
    </div>
  );
}

/** The last box of a form: what went wrong, the button, and a word when the server is slow. */
export function Finish({
  busy,
  slow,
  problem,
  children,
}: {
  busy: boolean;
  slow: boolean;
  problem: string | undefined;
  children: ReactNode;
}) {
  // Before the page's script is here the browser would send the form by itself, with the password in the address.
  // While the button is off neither a press nor the Enter key does that.
  const listening = useMounted();
  return (
    <>
      {problem && (
        <p role="alert" className={styles.alert}>
          {problem}
        </p>
      )}
      <Button type="submit" size="large" block disabled={busy || !listening}>
        {busy ? 'One moment…' : children}
      </Button>
      <p role="status" className={styles.slow}>
        {slow && 'The shop’s server is waking up. The first time can take a minute.'}
      </p>
    </>
  );
}
