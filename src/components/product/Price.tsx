import { formatPrice } from '@/domain/catalog/price';
import type { Product } from '@/domain/catalog/schema';

/** A price. One we made up says so beside it. `brief` leaves the note out, for tight places. */
export function Price({ price, brief = false }: { price: Product['price']; brief?: boolean }) {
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
