import Image from 'next/image';
import { Price } from '@/components/product/Price';
import { Button } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import { isFitted } from '@/domain/catalog/kinds';
import { AddToCart } from '@/features/cart/AddToCart';
import { useStockLeft } from '@/features/cart/stock';
import { StockNote } from '@/features/cart/StockNote';
import { SaveButton } from '@/features/saved/SaveButton';
import { useReportInset } from '@/features/studio/insets';
import { panelEdge } from '@/features/studio/panel-edge';
import { isShelved, pieceIndex, piecesIn, stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable, viewAt } from '@/features/studio/turntable';
import { PieceSwitcher, useDocked } from '@/features/wardrobe/PieceSwitcher';
import { ColorPicker } from './ColorPicker';
import { FootLength } from './FootLength';
import { MeasurementTable } from './MeasurementTable';
import styles from './ProductPanel.module.css';
import { SizePicker } from './SizePicker';
import { stretchNote } from './stretch';

export function ProductPanel({ selection }: { selection: Selection }) {
  const { product, colorway, size } = selection;
  const ref = useReportInset<HTMLElement>('product', panelEdge);
  const display = useStudio((s) => s.display);
  const { enterRoom, selectColor, selectSize } = useStudio.getState();
  const hangs = isFitted(product.asset.kind);
  const flat = display === 'list';
  const docked = useDocked();
  const left = useStockLeft();

  return (
    <div className={styles.layout} data-flat={flat}>
      {docked && <PieceSwitcher selection={selection} />}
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
        {!docked && <PieceSwitcher selection={selection} folded />}
        <div className={styles.title}>
          <p className={`${styles.index} numeric`}>
            {pieceIndex(product.id, colorway.id) + 1} of {piecesIn(product.category).length}
          </p>
          <h1 id="product-name">{product.name}</h1>
          <p className={styles.price}>
            <Price price={product.price} /> <StockNote left={left(selection)} />
          </p>
          {!flat && hangs && <TurnToggle />}
          <div className={styles.save}>
            <SaveButton ids={{ productId: product.id, colorId: colorway.id, sizeId: size.id }} name={product.name} />
          </div>
        </div>

        <ColorPicker product={product} value={colorway.id} onChange={selectColor} />
        <SizePicker product={product} value={size.id} onChange={selectSize} />

        <div className={styles.actions}>
          {product.modes.includes('avatar') && (
            <Button
              icon="figure"
              onClick={() => {
                useTurntable.getState().reset(product.asset.kind === 'shoe' ? 0.75 : 0);
                enterRoom('avatar');
              }}
            >
              {product.modes.includes('fit') ? 'Try it on a body' : 'See it on the avatar'}
            </Button>
          )}
          <Button tone="secondary" icon="camera" onClick={() => enterRoom('photo')}>
            Try it on my photo
          </Button>
          <AddToCart selection={selection} tone="secondary" />
        </div>

        {product.asset.kind === 'shoe' && <FootLength product={product} />}

        <div className={styles.about}>
          <p>{product.summary}</p>
          <p>
            {product.material}. {stretchNote(product)}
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
