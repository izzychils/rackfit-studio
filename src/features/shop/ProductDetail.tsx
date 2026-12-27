'use client';

import { useState } from 'react';
import { Price } from '@/components/product/Price';
import { Badge, Breadcrumbs, ButtonLink } from '@/components/ui';
import { catalog } from '@/content';
import { isFitted } from '@/domain/catalog/kinds';
import { canBuy, leftOf } from '@/domain/catalog/stock';
import { AddToCart } from '@/features/cart/AddToCart';
import { StockNote } from '@/features/cart/StockNote';
import { ColorPicker } from '@/features/product/ColorPicker';
import { MeasurementTable } from '@/features/product/MeasurementTable';
import { ProductStage } from '@/features/product/ProductStage';
import { SizePicker } from '@/features/product/SizePicker';
import { stretchNote } from '@/features/product/stretch';
import { SaveButton } from '@/features/saved/SaveButton';
import { CATEGORY_LABEL } from '@/features/studio/pieces';
import { PhotoHere } from './PhotoHere';
import styles from './ProductDetail.module.css';

/** Everything about one piece, and the way into the fitting room with it. */
export function ProductDetail({ productId, colorId }: { productId: string; colorId?: string }) {
  const first = catalog.pick({ productId, ...(colorId && { colorId }) })!;
  const { product } = first;
  const [color, setColor] = useState(first.colorway.id);
  const [wantedSize, setWantedSize] = useState<string | null>(null);
  const colorway = product.colorways.find((c) => c.id === color) ?? first.colorway;
  // Another colour can have run out of this size, so the page moves on to one that is there.
  const buyable = (id: string) => canBuy(product, colorway.id, id);
  const size =
    [wantedSize, first.size.id].flatMap((id) => product.sizes.filter((s) => s.id === id)).find((s) => buyable(s.id)) ??
    product.sizes.find((s) => buyable(s.id)) ??
    first.size;
  const sizeId = size.id;
  const studio = `/studio?item=${product.id}&color=${colorway.id}&size=${sizeId}`;
  const selection = { product, colorway, size };
  // The studio can only hang a piece that has a 3D shape.
  const inStudio = catalog.find(product.id) !== undefined;
  const category = CATEGORY_LABEL[product.category];

  return (
    <div className={styles.page}>
      <div className={styles.stage}>
        <ProductStage product={product} colorway={colorway} />
      </div>
      <div className={styles.info}>
        <Breadcrumbs
          trail={[
            { label: 'Shop', href: '/shop' },
            { label: category, href: `/shop?category=${product.category}` },
          ]}
          here={product.name}
        />
        <div className={styles.title}>
          <h1 className="display">{product.name}</h1>
          <SaveButton ids={{ productId, colorId: colorway.id, sizeId }} name={product.name} />
        </div>
        <p className={styles.price}>
          <Price price={product.price} />
          <StockNote left={leftOf(product, colorway.id, sizeId)} />
          {product.fresh && <Badge tone="lime">New</Badge>}
        </p>
        <p className={styles.summary}>{product.summary}</p>
        <ColorPicker product={product} value={colorway.id} onChange={setColor} />
        <SizePicker product={product} value={sizeId} onChange={setWantedSize} soldOut={(id) => !buyable(id)} />
        <div className={styles.actions}>
          <AddToCart selection={selection} size="large" />
          {inStudio && product.modes.includes('avatar') && (
            <ButtonLink href={`${studio}&room=avatar`} tone="secondary" size="large" icon="figure" block>
              {product.modes.includes('fit') ? 'Try it on a body' : 'See it on the avatar'}
            </ButtonLink>
          )}
          {inStudio && (
            <ButtonLink href={`${studio}&room=photo`} tone="secondary" size="large" icon="camera" block>
              Try it on my photo
            </ButtonLink>
          )}
        </div>
        <dl className={styles.facts}>
          <div>
            <dt>Cloth</dt>
            <dd>{product.material}</dd>
          </div>
          <div>
            <dt>Stretch</dt>
            <dd>{stretchNote(product)}</dd>
          </div>
        </dl>
        {isFitted(product.asset.kind) && <MeasurementTable product={product} activeSizeId={sizeId} />}
        {!inStudio && product.modes.includes('photo') && <PhotoHere selection={selection} />}
      </div>
    </div>
  );
}
