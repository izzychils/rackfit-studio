import { useId, type TextareaHTMLAttributes } from 'react';
import styles from '../TextField/TextField.module.css';

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string | undefined;
}

/** TextField for more than one line. */
export function TextArea({ label, hint, error, id, rows = 3, ...rest }: TextAreaProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  const note = error ?? hint;
  return (
    <div className={styles.field}>
      <label htmlFor={fieldId}>{label}</label>
      <div className={styles.box} data-invalid={error !== undefined}>
        <textarea
          id={fieldId}
          rows={rows}
          aria-invalid={error !== undefined}
          aria-describedby={note ? `${fieldId}-note` : undefined}
          {...rest}
        />
      </div>
      {note && (
        <p id={`${fieldId}-note`} className={error ? styles.error : styles.hint} role={error ? 'alert' : undefined}>
          {note}
        </p>
      )}
    </div>
  );
}
