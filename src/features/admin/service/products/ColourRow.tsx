import Image from 'next/image';
import { useRef, useState } from 'react';
import { Button, Icon, IconButton, Switch } from '@/components/ui';
import { colourways, type Colourway } from '../api';
import { Confirm } from '../../parts/Confirm';
import { Failed, Notice } from '../../parts/Notice';
import { useAction } from '../../use-resource';
import { garmentProblem, GARMENT_TYPES } from './garment-file';
import styles from './products.module.css';

/** One colour: its swatch, its garment picture, and whether it is in stock. */
export function ColourRow({ productId, colour, onChange }: { productId: string; colour: Colourway; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState<'colour' | 'picture' | null>(null);
  const [label, setLabel] = useState(colour.label);
  const file = useRef<HTMLInputElement>(null);

  const change = (work: () => Promise<unknown>) => {
    setProblem(null);
    void run(work).then((done) => {
      setAsking(null);
      if (done) onChange();
    });
  };
  const upload = async (picture: File) => {
    const wrong = await garmentProblem(picture);
    if (wrong) return setProblem(wrong);
    change(() => colourways.upload(productId, colour.id, picture, picture.name));
  };
  const rename = () => {
    const next = label.trim();
    if (!next) return setLabel(colour.label);
    if (next !== colour.label) change(() => colourways.update(productId, colour.id, { label: next }));
  };

  return (
    <li aria-busy={busy}>
      <div className={styles.thumb}>
        {colour.garment_image_url ? (
          <Image src={colour.garment_image_url} alt={`${colour.label} garment`} width={160} height={160} />
        ) : (
          <Icon name="image" size={26} />
        )}
      </div>
      <div className={styles.colour}>
        <div className={styles.label}>
          <label className={styles.hex}>
            <span className="sr-only">Swatch for {colour.label}</span>
            <input
              type="color"
              defaultValue={(colour.hex_code ?? '#cccccc').toLowerCase()}
              disabled={busy}
              // "change" fires once the picker closes. React's onChange fires for every step of a drag.
              onBlur={(e) => {
                const hex_code = e.currentTarget.value.toUpperCase();
                if (hex_code !== (colour.hex_code ?? '#CCCCCC'))
                  change(() => colourways.update(productId, colour.id, { hex_code }));
              }}
            />
          </label>
          <input
            aria-label={`Name of ${colour.label}`}
            value={label}
            maxLength={64}
            disabled={busy}
            onChange={(e) => setLabel(e.currentTarget.value)}
            onBlur={rename}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          <IconButton icon="trash" label={`Delete ${colour.label}`} disabled={busy} onClick={() => setAsking('colour')} />
        </div>
        <div className={styles.controls}>
          <Switch
            checked={colour.available}
            onChange={(available) => change(() => colourways.update(productId, colour.id, { available }))}
          >
            In stock
          </Switch>
          <Button tone="secondary" size="small" icon="upload" disabled={busy} onClick={() => file.current?.click()}>
            {busy ? 'Working…' : colour.garment_image_url ? 'Replace picture' : 'Add picture'}
          </Button>
          {colour.garment_image_url && (
            <Button tone="ghost" size="small" disabled={busy} onClick={() => setAsking('picture')}>
              Remove<span className="sr-only"> the picture of {colour.label}</span>
            </Button>
          )}
          <input
            ref={file}
            type="file"
            accept={GARMENT_TYPES}
            className="sr-only"
            tabIndex={-1}
            aria-label={`Garment picture for ${colour.label}`}
            onChange={(e) => {
              const chosen = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (chosen) void upload(chosen);
            }}
          />
        </div>
        {problem && <Notice tone="alert">{problem}</Notice>}
        {error && <Failed error={error} />}
      </div>
      {asking === 'colour' && (
        <Confirm
          title={`Delete ${colour.label}?`}
          action="Delete it"
          busy={busy}
          onClose={() => setAsking(null)}
          onConfirm={() => change(() => colourways.remove(productId, colour.id))}
        >
          <p>This deletes the colour and its garment picture. It cannot be undone.</p>
        </Confirm>
      )}
      {asking === 'picture' && (
        <Confirm
          title={`Remove the picture of ${colour.label}?`}
          action="Remove it"
          busy={busy}
          onClose={() => setAsking(null)}
          onConfirm={() => change(() => colourways.removePicture(productId, colour.id))}
        >
          <p>Shoppers cannot try this colour on a photo until you add another picture.</p>
        </Confirm>
      )}
    </li>
  );
}
