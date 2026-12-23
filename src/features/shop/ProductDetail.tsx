'use client';

import { useState } from 'react';
import { Price } from '@/components/product/Price';
import { Badge, Breadcrumbs, ButtonLink } from '@/components/ui';
import { catalog } from '@/content';
import { isFitted } from '@/domain/catalog/kinds';
import { ColorPicker } from '@/features/product/ColorPicker';
import { MeasurementTable } from '@/features/product/MeasurementTable';
import { ProductStage } from '@/features/product/ProductStage';
import { SizePicker } from '@/features/product/SizePicker';
import { stretchNote } from '@/features/product/stretch';
import { SaveButton } from '@/features/saved/SaveButton';
import { CATEGORY_LABEL } from '@/features/studio/pieces';
import styles from './ProductDetail.module.css';

/** Everything about one piece, and the way into the fitting room with it. */
export function ProductDetail({ productId, colorId }: { productId: string; colorId?: string }) {
  const first = catalog.resolve({ productId, ...(colorId && { colorId }) })!;
  const product = first.product;
  const [color, setColor] = useState(first.colorway.id);
  const [sizeId, setSizeId] = useState(first.size.id);
  const colorway = product.colorways.find((c) => c.id === color) ?? first.colorway;
  const studio = `/studio?item=${product.id}&color=${colorway.id}&size=${sizeId}`;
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
          {product.fresh && <Badge tone="lime">New</Badge>}
        </p>
        <p className={styles.summary}>{product.summary}</p>
        <ColorPicker product={product} value={colorway.id} onChange={setColor} />
        <SizePicker product={product} value={sizeId} onChange={setSizeId} />
        <div className={styles.actions}>
          {product.modes.includes('avatar') && (
            <ButtonLink href={`${studio}&room=avatar`} size="large" icon="figure" block>
              {product.modes.includes('fit') ? 'Compare sizes on a body' : 'See it on the avatar'}
            </ButtonLink>
          )}
          {product.modes.includes('photo') && colorway.photo && (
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
      </div>
    </div>
  );
}
