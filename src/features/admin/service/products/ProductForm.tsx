import { useState, type FormEvent } from 'react';
import { Button, Switch, TextArea, TextField } from '@/components/ui';
import type { ProductDraft, ProductMode } from '../api';
import { Failed, Notice } from '../../parts/Notice';
import { useAction } from '../../use-resource';
import { readFields, toSlug, type FieldErrors, type ProductFields } from './product-draft';
import styles from './products.module.css';

const MODE_LABEL: Record<ProductMode, readonly [string, string]> = {
  rack: ['On the 3D rail', 'Needs a 3D shape made for this site'],
  avatar: ['On the mannequin', 'Needs a 3D shape made for this site'],
  photo: ['On the shopper’s photo', 'Needs a garment picture for each colour'],
};

interface ProductFormProps {
  start: ProductFields;
  /** Already saved, so its id is fixed. */
  existing: boolean;
  action: string;
  onSave: (draft: ProductDraft) => Promise<unknown>;
}

export function ProductForm({ start, existing, action, onSave }: ProductFormProps) {
  const [fields, setFields] = useState(start);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  // Until it is typed by hand, the id follows the name.
  const [ownId, setOwnId] = useState(existing);
  const { busy, error, run, fieldError } = useAction();

  const change = (next: Partial<ProductFields>) => {
    setSaved(false);
    setFields((f) => ({ ...f, ...next }));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const read = readFields(fields);
    if ('errors' in read) return setErrors(read.errors);
    setErrors({});
    void run(() => onSave(read.draft)).then(setSaved);
  };
  const text = (name: 'name' | 'category' | 'price' | 'currency' | 'sizes' | 'sort_order') => ({
    name,
    value: fields[name],
    error: errors[name] ?? fieldError(name),
    autoComplete: 'off',
    onChange: (e: { currentTarget: { value: string } }) => change({ [name]: e.currentTarget.value }),
  });

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <TextField
        label="Name"
        maxLength={120}
        {...text('name')}
        onChange={({ currentTarget: { value } }) => change(ownId ? { name: value } : { name: value, id: toSlug(value) })}
      />
      <TextField
        label="Id"
        name="id"
        value={fields.id}
        readOnly={existing}
        autoComplete="off"
        spellCheck={false}
        hint={
          existing ? 'Fixed, because links and past try-ons use it.' : 'Used in the web address. It cannot be changed here later.'
        }
        error={errors.id ?? fieldError('id')}
        onChange={(e) => {
          setOwnId(true);
          change({ id: e.currentTarget.value });
        }}
      />
      <TextArea
        label="Description"
        value={fields.description}
        error={fieldError('description')}
        onChange={(e) => change({ description: e.currentTarget.value })}
      />
      <div className={styles.columns}>
        <TextField label="Price" inputMode="decimal" hint="Leave empty if it is not set yet." {...text('price')} />
        <TextField label="Currency" maxLength={3} {...text('currency')} />
      </div>
      <div className={styles.columns}>
        <TextField label="Category" list="known-categories" maxLength={64} {...text('category')} />
        <TextField label="Sizes" hint="Separate them with commas." placeholder="S, M, L" {...text('sizes')} />
      </div>
      <datalist id="known-categories">
        {['tops', 'bottoms', 'shoes', 'accessories'].map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <fieldset className={styles.modes}>
        <legend>Where shoppers can see it</legend>
        {Object.entries(MODE_LABEL).map(([key, [label, hint]]) => {
          const mode = key as ProductMode;
          return (
            <label key={mode}>
              <input
                type="checkbox"
                checked={fields.modes.includes(mode)}
                onChange={(e) =>
                  change({
                    modes: e.currentTarget.checked ? [...fields.modes, mode] : fields.modes.filter((m) => m !== mode),
                  })
                }
              />
              <span>
                {label}
                <small>{hint}</small>
              </span>
            </label>
          );
        })}
      </fieldset>
      <div className={styles.columns}>
        <TextField label="Order in the list" inputMode="numeric" hint="Lower numbers come first." {...text('sort_order')} />
        <div className={styles.shown}>
          <Switch checked={fields.is_active} onChange={(is_active) => change({ is_active })}>
            Show it in the shop
          </Switch>
        </div>
      </div>
      {error && <Failed error={error} />}
      {saved && existing && <Notice tone="good">Saved. The shop shows it from the next visit.</Notice>}
      <div>
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : action}
        </Button>
      </div>
    </form>
  );
}
