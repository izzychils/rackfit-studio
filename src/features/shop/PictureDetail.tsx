'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Price } from '@/components/product/Price';
import { Badge, Breadcrumbs, Icon } from '@/components/ui';
import { catalog } from '@/content';
import { toVariantId } from '@/domain/catalog/catalog';
import { PhotoFlow } from '@/features/photo/PhotoFlow';
import styles from './PictureDetail.module.css';
import page from './ProductDetail.module.css';

/** A piece without a 3D shape: its pictures, its facts, and photo try-on right here. */
export function PictureDetail({ id, colorId }: { id: string; colorId?: string }) {
  const piece = catalog.findExtra(id);
  const [color, setColor] = useState(colorId);
  if (!piece) return null;
  const colorway = piece.colorways.find((c) => c.id === color) ?? piece.colorways.find((c) => c.available) ?? piece.colorways[0];

  return (
    <div className={page.page}>
      <div className={page.stage}>
        <div className={styles.picture}>
          {colorway?.picture ? (
            <Image
              src={colorway.picture}
              alt={`${piece.name} in ${colorway.label}`}
              fill
              sizes="(min-width: 900px) 55vw, 100vw"
              priority
            />
          ) : (
            <Icon name="rack" size={96} />
          )}
        </div>
      </div>
      <div className={page.info}>
        <Breadcrumbs trail={[{ label: 'Shop', href: '/shop' }]} here={piece.name} />
        <h1 className={`display ${styles.name}`}>{piece.name}</h1>
        <p className={page.price}>
          <Price price={piece.price} />
          {colorway && !colorway.available && <Badge>Sold out</Badge>}
        </p>
        {piece.summary && <p className={page.summary}>{piece.summary}</p>}
        {piece.colorways.length > 0 && (
          <fieldset className={styles.colors}>
            <legend>Colour</legend>
            {piece.colorways.map((c) => (
              <label key={c.id}>
                <input
                  type="radio"
                  name="picture-colour"
                  value={c.id}
                  checked={c.id === colorway?.id}
                  disabled={!c.available}
                  onChange={() => setColor(c.id)}
                />
                <span>
                  {c.hex && <i style={{ background: c.hex }} />}
                  {c.label}
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {piece.sizes.length > 0 && (
          <dl className={page.facts}>
            <div>
              <dt>Sizes</dt>
              <dd>{piece.sizes.join(', ')}</dd>
            </div>
          </dl>
        )}
        {colorway?.photo && (
          <section className={styles.photo} aria-labelledby="photo-title">
            <h2 id="photo-title">See it on you</h2>
            <PhotoFlow
              key={colorway.id}
              piece={{
                variantId: toVariantId(piece.id, colorway.id),
                name: piece.name,
                colorLabel: colorway.label,
                offered: colorway.photo,
              }}
            />
          </section>
        )}
      </div>
    </div>
  );
}
