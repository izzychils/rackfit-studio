import { formatPrice } from '@/domain/catalog/price';
import type { Product } from '@/domain/catalog/schema';

/** A price. One we made up says so beside it. */
export function Price({
  price,
  brief = false,
}: {
  price: Product['price'] | null;
  /** Leaves out the note, for tight places. */ brief?: boolean;
}) {
  if (!price) return <>Price on request</>;
  return (
    <>
      {formatPrice(price)}
      {price.placeholder && !brief && (
        <>
          {' '}
          <span>sample price</span>
        </>
      )}
    </>
  );
}
