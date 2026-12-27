import { useState } from 'react';
import { Button, ButtonLink, type ButtonSize, type ButtonTone } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import { variantId } from '@/domain/shop/variant';
import { useMounted } from '@/hooks/use-mounted';
import styles from './AddToCart.module.css';
import { useCartStore } from './store';
import { useStockLeft } from './stock';

interface Looks {
  tone?: ButtonTone;
  size?: ButtonSize;
}

/** One piece into the cart, in the colour and size that are chosen. */
export function AddToCart({ selection, ...looks }: Looks & { selection: Selection }) {
  const { product, colorway, size } = selection;
  const left = useStockLeft()(selection);
  if (!product.price) return null;
  return (
    <AddVariant
      id={variantId({ productId: product.id, colorId: colorway.id, sizeId: size.id })}
      name={product.name}
      soldOut={left === 0 || !size.available || !colorway.available}
      {...looks}
    />
  );
}

interface AddVariantProps extends Looks {
  id: string;
  name: string;
  soldOut: boolean;
}

export function AddVariant({ id, name, soldOut, tone = 'primary', size = 'medium' }: AddVariantProps) {
  const { add, busy, failure } = useCartStore();
  const live = useMounted();
  // The message belongs to one variant, so choosing another one clears it.
  const [reply, setReply] = useState<{ id: string; ok: boolean } | null>(null);
  const answered = reply?.id === id ? reply : null;

  const press = async () => {
    const { refused } = await add([{ variantId: id }]).catch(() => ({ refused: [{ reason: '' }] }));
    if (refused[0]?.reason) useCartStore.setState({ failure: refused[0].reason });
    setReply({ id, ok: refused.length === 0 });
  };

  return (
    <div className={styles.add}>
      <Button tone={tone} size={size} icon="cart" block disabled={soldOut || busy !== null || !live} onClick={() => void press()}>
        {soldOut ? 'Sold out in this size' : busy === 'all' ? 'Adding…' : 'Add to cart'}
      </Button>
      <p role="status" className={styles.reply} data-ok={answered?.ok ?? true}>
        {answered && (answered.ok ? `${name} is in your cart.` : (failure ?? 'That did not work. Try again.'))}
      </p>
      {answered?.ok && (
        <ButtonLink href="/cart" tone="secondary" size={size} block trailing="arrow">
          See your cart
        </ButtonLink>
      )}
    </div>
  );
}
