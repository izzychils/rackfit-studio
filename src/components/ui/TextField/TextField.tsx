import { useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from '../Icon';
import styles from './TextField.module.css';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  icon?: IconName;
}

/** A labelled input. Its hint and error are read out with it. */
export function TextField({ label, hint, error, icon, className, id, ...rest }: TextFieldProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  const noteId = `${fieldId}-note`;
  const note = error ?? hint;
  return (
    <div className={cn(styles.field, className)}>
      <label htmlFor={fieldId}>{label}</label>
      <div className={styles.box} data-invalid={error !== undefined}>
        {icon && <Icon name={icon} size={18} />}
        <input id={fieldId} aria-invalid={error !== undefined} aria-describedby={note ? noteId : undefined} {...rest} />
      </div>
      {note && (
        <p id={noteId} className={error ? styles.error : styles.hint} role={error ? 'alert' : undefined}>
          {note}
        </p>
      )}
    </div>
  );
}
