import Image from 'next/image';
import Link from 'next/link';
import { Icon, IconButton } from '@/components/ui';
import { formatPrice } from '@/domain/catalog/price';
import { MAX_QUANTITY, type CartLine } from '@/domain/shop/cart';
import { pictureOf } from '@/features/studio/pieces';
import styles from './CartRow.module.css';

interface CartRowProps {
  line: CartLine;
  currency: string;
  busy: boolean;
  onQuantity: (quantity: number) => void;
}

export function CartRow({ line, currency, busy, onQuantity }: CartRowProps) {
  const { name, color, size, quantity, unitPrice, total, problem, left } = line;
  const href = `/shop/${line.productId}?color=${line.colorId}`;
  const full = quantity >= Math.min(left ?? MAX_QUANTITY, MAX_QUANTITY);
  const money = (amount: number) => formatPrice({ amount, currency });
  return (
    <li className={styles.row} aria-busy={busy}>
      <Link href={href} className={styles.picture} aria-hidden tabIndex={-1}>
        <LinePicture {...line} />
      </Link>
      <div className={styles.what}>
        <h2>
          <Link href={href}>{name}</Link>
        </h2>
        <p>
          {color}, {size}
        </p>
        {problem && (
          <p className={styles.problem} role="alert">
            {problem}
          </p>
        )}
      </div>
      <div className={styles.count} role="group" aria-label={`How many of ${name}`}>
        <IconButton
          icon="minus"
          label={quantity > 1 ? `One less ${name}` : `Remove ${name}`}
          disabled={busy}
          onClick={() => onQuantity(quantity - 1)}
        />
        <span className="numeric" aria-live="polite">
          {quantity}
        </span>
        <IconButton icon="plus" label={`One more ${name}`} disabled={busy || full} onClick={() => onQuantity(quantity + 1)} />
      </div>
      <div className={styles.price}>
        {unitPrice !== null && <b className="numeric">{money(total ?? unitPrice * quantity)}</b>}
        {unitPrice !== null && quantity > 1 && <span className="numeric">{money(unitPrice)} each</span>}
        <button type="button" disabled={busy} onClick={() => onQuantity(0)} aria-label={`Remove ${name} from the cart`}>
          Remove
        </button>
      </div>
    </li>
  );
}

/** One of our own stills, or the picture a seller put in. */
export function LinePicture({ productId, colorId, picture }: { productId: string; colorId: string; picture: string | null }) {
  const src = pictureOf(productId, colorId, picture);
  return src ? <Image src={src} alt="" width={200} height={200} sizes="100px" /> : <Icon name="rack" size={34} />;
}
