import { Select, TextArea, TextField } from '@/components/ui';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { useResource } from '../../use-resource';
import { categoriesApi } from '../api';
import { ColorList } from './ColorList';
import { DesignFields } from './DesignFields';
import type { Fields } from './product-fields';
import styles from './ProductForm.module.css';
import { SizeChart } from './SizeChart';

const STRETCH = [
  { value: '', label: 'Not said' },
  { value: 'none', label: 'None' },
  { value: 'low', label: 'A little' },
  { value: 'high', label: 'A lot' },
] as const;

export interface FormPart {
  fields: Fields;
  set: (change: Partial<Fields>) => void;
  errorFor: (field: string) => string | undefined;
}

interface ProductFormProps extends FormPart {
  /** What the price is for. It reads differently once there are variants. */
  priceHint: string;
}

/** Everything about a piece except how many there are. */
export function ProductForm({ fields, set, errorFor, priceHint }: ProductFormProps) {
  const categories = useResource('categories', categoriesApi.list);
  const part = { fields, set, errorFor };
  return (
    <div className={panel.stack}>
      <Panel title="The piece">
        <TextField
          label="Name"
          value={fields.name}
          maxLength={80}
          onChange={(e) => set({ name: e.currentTarget.value })}
          error={errorFor('name')}
        />
        <TextArea
          label="Description"
          value={fields.summary}
          maxLength={400}
          onChange={(e) => set({ summary: e.currentTarget.value })}
          error={errorFor('summary')}
        />
        <div className={panel.columns}>
          <TextField
            label="Material"
            value={fields.material}
            maxLength={120}
            onChange={(e) => set({ material: e.currentTarget.value })}
            hint="For example: 100% cotton, 220 g."
            error={errorFor('material')}
          />
          <TextField
            label="Price in naira"
            inputMode="decimal"
            value={fields.price}
            onChange={(e) => set({ price: e.currentTarget.value })}
            hint={priceHint}
            error={errorFor('priceKobo')}
          />
        </div>
        <div className={panel.row}>
          <Select
            label="Category"
            value={fields.categoryId}
            options={[
              { value: '', label: 'Choose one' },
              ...(categories.data ?? []).map((c) => ({ value: c.id, label: c.parentId ? `– ${c.name}` : c.name })),
            ]}
            onChange={(categoryId) => set({ categoryId })}
          />
          <Select label="Stretch" value={fields.stretch} options={STRETCH} onChange={(stretch) => set({ stretch })} />
        </div>
        {errorFor('categoryId') && (
          <p className={styles.error} role="alert">
            {errorFor('categoryId')}
          </p>
        )}
      </Panel>
      <ColorList {...part} />
      <SizeChart {...part} />
      <DesignFields {...part} />
    </div>
  );
}
