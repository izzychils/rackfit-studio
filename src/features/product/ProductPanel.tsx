import Image from 'next/image';
import { Button, RoundButton } from '@/components/controls';
import type { Selection } from '@/domain/catalog/catalog';
import { formatPrice } from '@/domain/catalog/price';
import { useReportInset } from '@/features/studio/insets';
import { panelEdge } from '@/features/studio/panel-edge';
import { isShelved, pieceIndex, piecesIn, stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable, viewAt } from '@/features/studio/turntable';
import { ColorPicker } from './ColorPicker';
import { FootLength } from './FootLength';
import { MeasurementTable } from './MeasurementTable';
import styles from './ProductPanel.module.css';
import { SizePicker } from './SizePicker';

const STRETCH = {
  none: 'No stretch.',
  low: 'A little stretch.',
  high: 'Stretches easily.',
  unknown: 'Stretch not stated.',
} as const;

export function ProductPanel({ selection }: { selection: Selection }) {
  const { product, colorway, size } = selection;
  const ref = useReportInset<HTMLElement>('product', panelEdge);
  const display = useStudio((s) => s.display);
  const saved = useStudio((s) => s.saved);
  const { enterRoom, toggleSaved } = useStudio.getState();
  const isSaved = saved?.productId === product.id && saved.colorId === colorway.id && saved.sizeId === size.id;
  const hangs = product.asset.kind === 'top' || product.asset.kind === 'trousers';
  const flat = display === 'list';

  return (
    <div className={styles.layout} data-flat={flat}>
      {flat && (
        <Image
          className={styles.still}
          src={stillPath(product, colorway)}
          alt={`${product.name} in ${colorway.label}`}
          width={900}
          height={900}
          sizes="(min-width: 900px) 55vw, 100vw"
          loading="eager"
        />
      )}
      <section ref={ref} className={styles.panel} data-solid={isShelved(product.category)} aria-labelledby="product-name">
        <div className={styles.title}>
          <p className={`${styles.index} numeric`}>
            {pieceIndex(product.id, colorway.id) + 1} of {piecesIn(product.category).length}
          </p>
          <h1 id="product-name">{product.name}</h1>
          <p className={styles.price}>
            {formatPrice(product.price)} <span>sample price</span>
          </p>
          {!flat && hangs && <TurnToggle />}
          <div className={styles.save}>
            <RoundButton
              icon="bookmark"
              filled={isSaved}
              label={isSaved ? 'Remove saved look' : 'Save this look'}
              onClick={toggleSaved}
            />
          </div>
        </div>

        <ColorPicker selection={selection} />
        <SizePicker selection={selection} />

        <div className={styles.actions}>
          {product.modes.includes('avatar') && (
            <Button
              icon="figure"
              onClick={() => {
                useTurntable.getState().reset(product.asset.kind === 'shoe' ? 0.75 : 0);
                enterRoom('avatar');
              }}
            >
              {product.modes.includes('fit') ? 'Compare sizes on a body' : 'See it on the avatar'}
            </Button>
          )}
          {product.modes.includes('photo') && (
            <Button tone="secondary" icon="camera" onClick={() => enterRoom('photo')}>
              Try it on my photo
            </Button>
          )}
        </div>

        {product.asset.kind === 'shoe' && <FootLength product={product} />}

        <div className={styles.about}>
          <p>{product.summary}</p>
          <p>
            {product.material}. {STRETCH[product.stretch ?? 'unknown']}
          </p>
        </div>
        {hangs && <MeasurementTable product={product} activeSizeId={size.id} />}
      </section>
    </div>
  );
}

function TurnToggle() {
  const view = useTurntable((s) => viewAt(s.angle));
  const show = useTurntable((s) => s.show);
  const back = view === 'back';
  return (
    <button type="button" className={styles.turn} onClick={() => show(back ? 'front' : 'back')}>
      <span aria-hidden data-on={!back} />
      <span aria-hidden data-on={back} />
      {back ? 'Turn to front' : 'Turn to back'}
    </button>
  );
}
