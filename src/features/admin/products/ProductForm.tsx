import type { ReactNode } from 'react';
import { Select, Switch, TextArea, TextField } from '@/components/ui';
import { wardrobe } from '@/content';
import { assetKindSchema, finishSchema, type AssetKind, type Finish, type Mode } from '@/domain/catalog/schema';
import { Panel } from '../parts/Panel';
import panel from '../parts/Panel.module.css';
import { AdviceChecks } from './AdviceChecks';
import { FitGuide } from './FitGuide';
import styles from './products.module.css';
import { wearsPhotos } from './read-fields';
import { SizeChart } from './SizeChart';
import type { FormPart } from './use-product-form';

const STRETCH = [
  { value: '', label: 'Not said' },
  { value: 'none', label: 'None' },
  { value: 'low', label: 'A little' },
  { value: 'high', label: 'A lot' },
] as const;
const CATEGORIES = [
  { value: 'tops', label: 'Tops, jackets and dresses' },
  { value: 'bottoms', label: 'Trousers and skirts' },
  { value: 'shoes', label: 'Shoes' },
  { value: 'accessories', label: 'Accessories' },
] as const;
const named = <T extends string>(values: readonly T[]) =>
  values.map((value) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }));
const KINDS = named<AssetKind>(assetKindSchema.options);
const FINISHES = named<Finish>(finishSchema.options);

interface ProductFormProps extends FormPart {
  priceHint: string;
  /** Between the facts and the sizes. A new product picks its colours here. */
  children?: ReactNode;
}

/** Everything about a piece except its pictures and how many there are. */
export function ProductForm({ fields, set, errorFor, priceHint, children }: ProductFormProps) {
  const part = { fields, set, errorFor };
  const text = (name: 'name' | 'material' | 'price' | 'covers' | 'sortOrder') => ({
    value: fields[name],
    autoComplete: 'off',
    onChange: (e: { currentTarget: { value: string } }) => set({ [name]: e.currentTarget.value }),
  });
  const shaped = wardrobe.find(fields.id) !== undefined;
  return (
    <div className={panel.stack}>
      <Panel title="The piece">
        <TextField label="Name" maxLength={120} error={errorFor('name')} {...text('name')} />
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
            maxLength={160}
            hint="For example: 100% cotton, 220 g."
            error={errorFor('material')}
            {...text('material')}
          />
          <TextField label="Price in naira" inputMode="decimal" hint={priceHint} error={errorFor('price')} {...text('price')} />
        </div>
        <div className={panel.row}>
          <Select label="Category" value={fields.category} options={CATEGORIES} onChange={(category) => set({ category })} />
          <Select label="Stretch" value={fields.stretch} options={STRETCH} onChange={(stretch) => set({ stretch })} />
        </div>
        <Switch checked={fields.isActive} onChange={(isActive) => set({ isActive })}>
          Show it in the shop
        </Switch>
      </Panel>
      {children}
      <SizeChart {...part} />
      <Panel title="How shoppers can try it">
        <Ways {...part} shaped={shaped} />
      </Panel>
      {fields.modes.includes('fit') && <FitGuide {...part} />}
      {(fields.modes.includes('fit') || fields.category === 'shoes') && <AdviceChecks fields={fields} />}
      <Panel title="More">
        {!shaped && (
          <div className={panel.row}>
            <Select label="Kind of piece" value={fields.kind} options={KINDS} onChange={(kind) => set({ kind })} />
            <Select label="Cloth" value={fields.finish} options={FINISHES} onChange={(finish) => set({ finish })} />
          </div>
        )}
        {fields.category === 'shoes' && (
          <TextField
            label="How much of the foot it hides, in cm"
            inputMode="decimal"
            hint="0 for a slide, about 8 for a sneaker."
            error={errorFor('asset.coversFootCm')}
            {...text('covers')}
          />
        )}
        <Switch checked={fields.fresh} onChange={(fresh) => set({ fresh })}>
          Say that it is new
        </Switch>
        <Switch checked={fields.hero} onChange={(hero) => set({ hero })}>
          Put it at the front
        </Switch>
        <div className={panel.columns}>
          <TextField
            label="Order in the list"
            inputMode="numeric"
            hint="Lower numbers come first."
            error={errorFor('sortOrder')}
            {...text('sortOrder')}
          />
          <TextField
            label="Who owns the pictures"
            value={fields.owner}
            error={errorFor('rights.owner')}
            onChange={(e) => set({ owner: e.currentTarget.value })}
          />
          <TextField
            label="Their licence"
            value={fields.license}
            error={errorFor('rights.license')}
            onChange={(e) => set({ license: e.currentTarget.value })}
          />
        </div>
      </Panel>
    </div>
  );
}

function Ways({ fields, set, shaped }: FormPart & { shaped: boolean }) {
  const { modes, category } = fields;
  const noShape = shaped ? null : 'Needs a 3D shape that is built into this site';
  const ways: readonly { mode: Mode; label: string; hint: string; closed: boolean }[] = [
    { mode: 'rack', label: 'On the 3D rail', hint: noShape ?? 'It hangs with the others in the studio', closed: !shaped },
    { mode: 'avatar', label: 'On the mannequin', hint: noShape ?? 'In every size, on every body', closed: !shaped },
    {
      mode: 'photo',
      label: 'On their own photo',
      hint: wearsPhotos(category) ? 'Each colour needs a garment picture' : 'Only for clothes, not for shoes or accessories',
      closed: !wearsPhotos(category),
    },
    { mode: 'fit', label: 'Fit advice', hint: 'Says how each size sits, from the size chart', closed: false },
  ];
  return (
    <fieldset className={styles.modes}>
      <legend className="sr-only">How shoppers can try it</legend>
      {ways.map(({ mode, label, hint, closed }) => (
        <label key={mode}>
          <input
            type="checkbox"
            checked={modes.includes(mode) && !(closed && mode === 'photo')}
            // Something switched on that no longer works can still be switched off.
            disabled={closed && !modes.includes(mode)}
            onChange={(e) => set({ modes: e.currentTarget.checked ? [...modes, mode] : modes.filter((m) => m !== mode) })}
          />
          <span>
            {label}
            <small>{hint}</small>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
