import { useState } from 'react';
import { Button, ButtonLink, type ButtonSize, type ButtonTone } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import { variantKey } from '@/domain/shop/cart';
import { useMounted } from '@/hooks/use-mounted';
import styles from './AddToCart.module.css';
import { isForSale, wanted } from './stock';
import { useAdd, useCartStore } from './store';

interface AddToCartProps {
  selection: Selection;
  tone?: ButtonTone;
  size?: ButtonSize;
}

/** One piece into the cart, in the colour and size that are chosen. */
export function AddToCart({ selection, tone = 'primary', size = 'medium' }: AddToCartProps) {
  const { busy, landed } = useCartStore();
  const add = useAdd();
  const live = useMounted();
  const piece = wanted(selection);
  const id = variantKey(piece);
  // The message belongs to one variant, so choosing another one clears it.
  const [reply, setReply] = useState<{ id: string; reason: string | null } | null>(null);
  const answered = reply?.id === id ? reply : landed.includes(id) ? { id, reason: null } : null;
  const sellable = isForSale(selection);

  const press = async () => {
    const refused = await add([piece]);
    const { failure: silence } = useCartStore.getState();
    if (refused || silence) setReply({ id, reason: refused?.[0]?.reason ?? silence });
  };

  return (
    <div className={styles.add}>
      <Button
        tone={tone}
        size={size}
        icon="cart"
        block
        disabled={!sellable || busy !== null || !live}
        onClick={() => void press()}
      >
        {!sellable ? 'Sold out in this size' : busy === 'all' ? 'Adding…' : 'Add to cart'}
      </Button>
      <p role="status" className={styles.reply} data-ok={!answered?.reason}>
        {answered && (answered.reason ?? `${piece.name} is in your cart.`)}
      </p>
      {answered && !answered.reason && (
        <ButtonLink href="/cart" tone="secondary" size={size} block trailing="arrow">
          See your cart
        </ButtonLink>
      )}
    </div>
  );
}
