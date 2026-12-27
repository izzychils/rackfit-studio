import { useEffect, useState } from 'react';
import { Segments, Skeleton } from '@/components/ui';
import type { Shelf } from '@/domain/shop/contract';
import { formatKobo } from '@/domain/shop/money';
import { cartApi } from '@/features/cart/api';
import { AddVariant } from '@/features/cart/AddToCart';
import { StockNote } from '@/features/cart/StockNote';
import { SizeChart } from '@/features/product/MeasurementTable';
import styles from './PictureDetail.module.css';

interface BuyPictureProps {
  id: string;
  name: string;
  colorId: string | undefined;
}

/** Size, price and cart for a piece that only the shop's own records know. */
export function BuyPicture({ id, name, colorId }: BuyPictureProps) {
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [wanted, setWanted] = useState<string | null>(null);
  useEffect(() => {
    cartApi.shelf(id).then(setShelf, (e: Error) => setFailure(e.message));
  }, [id]);
  if (failure)
    return (
      <p className={styles.failure} role="alert">
        {failure}
      </p>
    );
  if (!shelf) return <Skeleton height={150} />;

  const inColor = shelf.variants.filter((v) => v.colorId === colorId);
  const leftOf = (sizeId: string) => inColor.find((v) => v.sizeId === sizeId)?.left ?? 0;
  const { sizes } = shelf;
  const size = sizes.find((s) => s.id === wanted) ?? sizes.find((s) => leftOf(s.id) > 0) ?? sizes[0];
  const variant = inColor.find((v) => v.sizeId === size?.id);
  if (!size) return null;
  const measured = sizes.some((s) => Object.keys(s.measurements).length > 0);
  return (
    <div className={styles.buy}>
      {sizes.length > 1 && (
        <Segments
          name="size"
          legend="Size"
          options={sizes.map((s) => ({ value: s.id, label: s.label, disabled: leftOf(s.id) === 0 }))}
          value={size.id}
          onChange={setWanted}
        />
      )}
      {variant && (
        <p className={styles.each}>
          <b className="numeric">{formatKobo(variant.priceKobo)}</b> <StockNote left={variant.left} />
        </p>
      )}
      <AddVariant id={variant?.id ?? ''} name={name} soldOut={!variant || variant.left <= 0} size="large" />
      {measured ? (
        <SizeChart sizes={sizes} activeSizeId={size.id} note="In centimetres, as the seller measured them." />
      ) : (
        <p className={styles.quiet}>We need the size chart to estimate fit, and the seller has not given one for this piece.</p>
      )}
    </div>
  );
}
