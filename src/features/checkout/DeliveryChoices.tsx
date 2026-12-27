import type { DeliveryChoice } from '@/domain/shop/contract';
import { formatWindow } from '@/domain/shop/delivery';
import { formatKobo } from '@/domain/shop/money';
import styles from './Checkout.module.css';

interface DeliveryChoicesProps {
  choices: readonly DeliveryChoice[];
  value: string;
  onChange: (id: string) => void;
}

export function DeliveryChoices({ choices, value, onChange }: DeliveryChoicesProps) {
  return (
    <fieldset className={styles.choices}>
      <legend>How should it get to you?</legend>
      {choices.map((c) => (
        <label key={c.id}>
          <input type="radio" name="delivery" value={c.id} checked={c.id === value} onChange={() => onChange(c.id)} />
          <span>
            <strong>{c.name}</strong>
            <small>Arrives {formatWindow(c)}</small>
          </span>
          <b className="numeric">{c.feeKobo === 0 ? 'Free' : formatKobo(c.feeKobo)}</b>
        </label>
      ))}
    </fieldset>
  );
}
