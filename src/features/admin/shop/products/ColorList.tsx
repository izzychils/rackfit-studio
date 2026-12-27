import Image from 'next/image';
import { useState } from 'react';
import { Button, Icon, IconButton } from '@/components/ui';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { productsApi } from '../api';
import { blankColor, type ColorRow } from './product-fields';
import styles from './ProductForm.module.css';
import type { FormPart } from './ProductForm';

const MOST = 16;

export function ColorList({ fields, set, errorFor }: FormPart) {
  const { colors } = fields;
  const change = (key: number, next: Partial<ColorRow>) =>
    set({ colors: colors.map((c) => (c.key === key ? { ...c, ...next } : c)) });
  return (
    <Panel
      title="Colours"
      lead="Every colour is sold in every size. A picture on a see-through background looks best. All of them need one before the piece can be published."
    >
      <ul className={styles.colors}>
        {colors.map((c, i) => (
          <Row
            key={c.key}
            color={c}
            error={errorFor(`colors.${i}.label`) ?? errorFor(`colors.${i}.hex`)}
            only={colors.length === 1}
            onChange={(next) => change(c.key, next)}
            onRemove={() => set({ colors: colors.filter((other) => other.key !== c.key) })}
          />
        ))}
      </ul>
      {errorFor('colors') && colors.every((_, i) => !errorFor(`colors.${i}.label`)) && (
        <p className={styles.error} role="alert">
          {errorFor('colors')}
        </p>
      )}
      <div className={panel.row}>
        <Button
          size="small"
          tone="secondary"
          icon="plus"
          disabled={colors.length >= MOST}
          onClick={() => set({ colors: [...colors, blankColor()] })}
        >
          Add a colour
        </Button>
      </div>
    </Panel>
  );
}

interface RowProps {
  color: ColorRow;
  error: string | undefined;
  only: boolean;
  onChange: (next: Partial<ColorRow>) => void;
  onRemove: () => void;
}

function Row({ color, error, only, onChange, onRemove }: RowProps) {
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = color.label || 'this colour';
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setSending(true);
    setProblem(null);
    try {
      onChange({ picture: (await productsApi.addPicture(file)).url });
    } catch (failure) {
      setProblem((failure as Error).message);
    } finally {
      setSending(false);
    }
  };
  return (
    <li aria-busy={sending}>
      <label className={styles.picture} title={color.picture ? 'Change the picture' : 'Add a picture'}>
        {color.picture ? (
          <Image src={color.picture} alt="" width={160} height={160} unoptimized />
        ) : (
          <Icon name="image" size={24} />
        )}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label={`Picture of ${name}`}
          disabled={sending}
          onChange={(e) => {
            void upload(e.currentTarget.files?.[0]);
            e.currentTarget.value = '';
          }}
        />
      </label>
      <div className={styles.color}>
        <input
          type="color"
          aria-label={`Shade of ${name}`}
          value={color.hex}
          onChange={(e) => onChange({ hex: e.currentTarget.value })}
        />
        <input
          className={styles.small}
          aria-label="Colour name"
          placeholder="Name, e.g. Ocean"
          value={color.label}
          maxLength={40}
          aria-invalid={error !== undefined}
          onChange={(e) => onChange({ label: e.currentTarget.value })}
        />
        {(error || problem || sending) && (
          <p className={error || problem ? styles.error : panel.quiet} role={error || problem ? 'alert' : 'status'}>
            {error ?? problem ?? 'Sending the picture…'}
          </p>
        )}
      </div>
      <IconButton icon="trash" label={`Remove ${name}`} disabled={only} onClick={onRemove} />
    </li>
  );
}
