import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui';
import styles from './parts.module.css';

interface ConfirmProps {
  title: string;
  /** What will happen, and whether it can be undone. */
  children: ReactNode;
  /** The verb on the button, e.g. "Delete it". */
  action: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Asks before something that cannot be taken back. The browser traps focus and handles Escape. */
export function Confirm({ title, children, action, busy = false, onConfirm, onClose }: ConfirmProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={styles.confirm}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id={id}>{title}</h2>
      <div>{children}</div>
      <div className={styles.answer}>
        <Button tone="secondary" onClick={onClose} disabled={busy}>
          Keep it
        </Button>
        <Button className={styles.danger} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : action}
        </Button>
      </div>
    </dialog>
  );
}
