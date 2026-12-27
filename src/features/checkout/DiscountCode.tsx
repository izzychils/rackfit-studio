import { useState } from 'react';
import { Button, TextField } from '@/components/ui';
import styles from './Checkout.module.css';

interface DiscountCodeProps {
  /** The code that is counted in the total. */
  code: string | null;
  problem: string | null;
  onUse: (code: string | null) => void;
}

export function DiscountCode({ code, problem, onUse }: DiscountCodeProps) {
  const [text, setText] = useState('');
  if (code)
    return (
      <p className={styles.code}>
        <span>
          Code <strong>{code}</strong> is on.
        </span>
        <button type="button" onClick={() => onUse(null)}>
          Take it off
        </button>
      </p>
    );
  return (
    <div className={styles.code}>
      <TextField
        label="Discount code"
        value={text}
        error={problem ?? undefined}
        autoComplete="off"
        onChange={(e) => setText(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          // Enter here means "use this code", not "pay".
          e.preventDefault();
          onUse(text.trim() || null);
        }}
      />
      <Button tone="secondary" onClick={() => onUse(text.trim() || null)}>
        Use
      </Button>
    </div>
  );
}
