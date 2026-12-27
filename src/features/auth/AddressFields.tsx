import { TextField } from '@/components/ui';
import type { Address } from '@/domain/shop/account';
import { NIGERIAN_STATES, stateLabel } from '@/domain/shop/states';
import type { Mistakes } from '@/lib/form';
import styles from './AddressFields.module.css';

interface AddressFieldsProps {
  /** What the boxes start with. */
  start: Partial<Address>;
  mistakes: Mistakes;
  onFix?: ((field: keyof Address) => void) | undefined;
}

/** Who a parcel is for and where it goes. Used at the checkout and on the account page. */
export function AddressFields({ start, mistakes, onFix }: AddressFieldsProps) {
  const field = (name: keyof Address) => ({
    name,
    defaultValue: start[name] ?? '',
    error: mistakes[name],
    onChange: () => onFix?.(name),
  });
  return (
    <div className={styles.fields}>
      <TextField label="Who is it for?" autoComplete="shipping name" {...field('name')} />
      <TextField
        label="Phone"
        type="tel"
        autoComplete="shipping tel"
        inputMode="tel"
        placeholder="0803 123 4567"
        hint="For the courier"
        {...field('phone')}
      />
      <TextField label="Street address" autoComplete="shipping street-address" className={styles.wide!} {...field('street')} />
      <TextField label="Town or city" autoComplete="shipping address-level2" {...field('city')} />
      <div className={styles.state}>
        <label htmlFor="address-state">State</label>
        <select
          id="address-state"
          name="state"
          autoComplete="shipping address-level1"
          defaultValue={start.state ?? ''}
          aria-invalid={Boolean(mistakes['state'])}
          onChange={() => onFix?.('state')}
        >
          <option value="">Choose a state</option>
          {NIGERIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {stateLabel(s)}
            </option>
          ))}
        </select>
        {mistakes['state'] && <p role="alert">{mistakes['state']}</p>}
      </div>
    </div>
  );
}

/** The address as it stands in a form. */
export const addressIn = (form: HTMLFormElement): Address => {
  const data = new FormData(form);
  const value = (name: string) => String(data.get(name) ?? '').trim();
  return { name: value('name'), phone: value('phone'), street: value('street'), city: value('city'), state: value('state') };
};
