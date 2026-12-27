import Image from 'next/image';
import { useState } from 'react';
import { Badge, Button, Icon, IconButton, Switch } from '@/components/ui';
import { wardrobe } from '@/content';
import { stillPath } from '@/features/studio/pieces';
import { colourways, type AdminColour, type AdminProduct, type PictureKind } from '../api';
import { Confirm } from '../parts/Confirm';
import { Failed, Notice } from '../parts/Notice';
import { useAction } from '../use-resource';
import { PictureButton } from './PictureButton';
import styles from './products.module.css';

interface ColourRowProps {
  product: AdminProduct;
  colour: AdminColour;
  shaped: boolean;
  /** A product keeps at least one colour. */
  only: boolean;
  onChange: () => void;
}

/** What to look at for one colour: the seller's picture, or our own render. */
export function pictureFor(product: AdminProduct, colour: AdminColour): string | null {
  const ours = wardrobe.find(product.id);
  const known = ours?.colorways.find((c) => c.id === colour.id);
  return colour.garmentImageUrl ?? colour.picture ?? (ours && known ? stillPath(ours, known) : null);
}

/** One colour: its shades, its pictures, and whether it is sold. */
export function ColourRow({ product, colour, shaped, only, onChange }: ColourRowProps) {
  const { busy, error, run } = useAction();
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState<'colour' | PictureKind | null>(null);
  const [label, setLabel] = useState(colour.label);

  const change = (work: () => Promise<unknown>) => {
    setProblem(null);
    void run(work).then((done) => {
      setAsking(null);
      if (done) onChange();
    });
  };
  const upload = (kind: PictureKind) => (file: File) =>
    change(() => colourways.upload(product.id, colour.id, kind, file, file.name));
  const rename = () => {
    const next = label.trim();
    if (!next) return setLabel(colour.label);
    if (next !== colour.label) change(() => colourways.update(product.id, colour.id, { label: next }));
  };
  const shade = (name: 'hex' | 'trimHex', what: string) => (
    <label className={styles.hex} data-small={name === 'trimHex'}>
      <span className="sr-only">
        {what} of {colour.label}
      </span>
      <input
        type="color"
        title={what}
        defaultValue={colour[name]}
        disabled={busy}
        // "blur" fires once the picker closes. React's onChange fires for every step of a drag.
        onBlur={(e) => {
          const next = e.currentTarget.value.toLowerCase();
          if (next !== colour[name]) change(() => colourways.update(product.id, colour.id, { [name]: next }));
        }}
      />
    </label>
  );

  const picture = pictureFor(product, colour);
  const known = wardrobe.find(product.id)?.colorways.some((c) => c.id === colour.id) ?? false;
  const tryable = product.modes.includes('photo');
  return (
    <li aria-busy={busy}>
      <div className={styles.thumb}>
        {picture ? <Image src={picture} alt={colour.label} width={160} height={160} /> : <Icon name="image" size={26} />}
      </div>
      <div className={styles.colour}>
        <div className={styles.label}>
          {shade('hex', 'Cloth')}
          {shade('trimHex', 'Trim')}
          <input
            aria-label={`Name of ${colour.label}`}
            value={label}
            maxLength={64}
            disabled={busy}
            onChange={(e) => setLabel(e.currentTarget.value)}
            onBlur={rename}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          />
          <IconButton icon="trash" label={`Delete ${colour.label}`} disabled={busy || only} onClick={() => setAsking('colour')} />
        </div>
        <div className={styles.controls}>
          <Switch
            checked={colour.available}
            onChange={(available) => change(() => colourways.update(product.id, colour.id, { available }))}
          >
            Sold
          </Switch>
          {tryable && <Badge tone={colour.photo ? 'good' : 'plain'}>{colour.photo ? 'Photo try-on' : 'No photo try-on'}</Badge>}
        </div>
        <div className={styles.controls}>
          {tryable && (
            <PictureButton
              label={`Garment picture for ${colour.label}`}
              what="try-on picture"
              has={colour.garmentImageUrl !== null}
              busy={busy}
              onPick={upload('garment-image')}
              onProblem={setProblem}
            />
          )}
          {!known && (
            <PictureButton
              label={`Shop picture for ${colour.label}`}
              what="shop picture"
              has={colour.picture !== undefined}
              busy={busy}
              onPick={upload('picture')}
              onProblem={setProblem}
            />
          )}
          {colour.garmentImageUrl && (
            <Button tone="ghost" size="small" disabled={busy} onClick={() => setAsking('garment-image')}>
              Remove<span className="sr-only"> the try-on picture of {colour.label}</span>
            </Button>
          )}
        </div>
        {shaped && !known && !colour.picture && (
          <Notice>This site has no render of {colour.label}. It stays out of the shop until it has a shop picture.</Notice>
        )}
        {problem && <Notice tone="alert">{problem}</Notice>}
        {error && <Failed error={error} />}
      </div>
      {asking === 'colour' && (
        <Confirm
          title={`Delete ${colour.label}?`}
          action="Delete it"
          busy={busy}
          onClose={() => setAsking(null)}
          onConfirm={() => change(() => colourways.remove(product.id, colour.id))}
        >
          <p>This deletes the colour and its pictures. It cannot be undone. To stop selling it for a while, turn off “Sold”.</p>
        </Confirm>
      )}
      {asking === 'garment-image' && (
        <Confirm
          title={`Remove the picture of ${colour.label}?`}
          action="Remove it"
          busy={busy}
          onClose={() => setAsking(null)}
          onConfirm={() => change(() => colourways.removePicture(product.id, colour.id, 'garment-image'))}
        >
          <p>Shoppers cannot try this colour on a photo until you add another picture.</p>
        </Confirm>
      )}
    </li>
  );
}
