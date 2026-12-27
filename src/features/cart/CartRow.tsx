import Image from 'next/image';
import Link from 'next/link';
import { Badge, Icon, IconButton } from '@/components/ui';
import type { CartLine } from '@/domain/shop/contract';
import { MAX_QUANTITY } from '@/domain/shop/contract';
import { formatKobo } from '@/domain/shop/money';
import styles from './CartRow.module.css';

interface CartRowProps {
  line: CartLine;
  busy: boolean;
  onQuantity: (quantity: number) => void;
}

export function CartRow({ line, busy, onQuantity }: CartRowProps) {
  const { name, color, size, material, picture, quantity, unitKobo, design, problem, left } = line;
  const href = `/shop/${line.productId}?color=${line.colorId}`;
  const each = unitKobo + (design?.feeKobo ?? 0);
  const full = quantity >= Math.min(left, MAX_QUANTITY);
  return (
    <li className={styles.row} aria-busy={busy}>
      <Link href={href} className={styles.picture} aria-hidden tabIndex={-1}>
        <LinePicture src={design?.preview ?? picture} />
      </Link>
      <div className={styles.what}>
        <h2>
          <Link href={href}>{name}</Link>
        </h2>
        <p>
          {color}, {size}
        </p>
        <p className={styles.quiet}>{material}</p>
        {design && (
          <p className={styles.design}>
            <Badge tone="accent">Your design</Badge> printing {formatKobo(design.feeKobo)} each.{' '}
            <Link href="/design">Change it</Link>
          </p>
        )}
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
        <b className="numeric">{formatKobo(each * quantity)}</b>
        {quantity > 1 && <span className="numeric">{formatKobo(each)} each</span>}
        <button type="button" disabled={busy} onClick={() => onQuantity(0)} aria-label={`Remove ${name} from the cart`}>
          Remove
        </button>
      </div>
    </li>
  );
}

/** A garment still, a shopper's design, or a seller's own picture. */
export function LinePicture({ src }: { src: string | null }) {
  if (!src) return <Icon name="rack" size={34} />;
  // Signed, private pictures must not go through the public image optimiser.
  // eslint-disable-next-line @next/next/no-img-element
  if (src.startsWith('/api/')) return <img src={src} alt="" loading="lazy" />;
  return <Image src={src} alt="" width={200} height={200} sizes="100px" />;
}
