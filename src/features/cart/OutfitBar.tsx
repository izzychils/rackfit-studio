import { useState } from 'react';
import { Button, ButtonLink, Dialog } from '@/components/ui';
import { catalog } from '@/content';
import type { Selection } from '@/domain/catalog/catalog';
import { formatKobo, toKobo } from '@/domain/shop/money';
import { variantId } from '@/domain/shop/variant';
import styles from './OutfitBar.module.css';
import { useCartStore } from './store';
import { useStockLeft } from './stock';

const idOf = ({ product, colorway, size }: Selection) =>
  variantId({ productId: product.id, colorId: colorway.id, sizeId: size.id });
const named = ({ product, size }: Selection) => (product.sizes.length > 1 ? `${product.name} in ${size.label}` : product.name);

/** The outfit as one thing to buy. Pressing twice never puts a piece in twice. */
export function OutfitBar({ pieces: outfit, plain = false }: { pieces: readonly Selection[]; plain?: boolean }) {
  const left = useStockLeft();
  const { busy, failure, add } = useCartStore();
  const [asking, setAsking] = useState(false);
  const [added, setAdded] = useState<{ pieces: string; note: string } | null>(null);
  // By what is in it. The list itself is made again every time the room is drawn.
  const pieces = outfit.map(idOf).join(' ');

  const canBuy = (s: Selection) => s.product.price !== null && s.size.available && catalog.find(s.product.id) && left(s) !== 0;
  const ready = outfit.filter(canBuy);
  const missing = outfit.filter((s) => !canBuy(s));
  const total = ready.reduce((sum, s) => sum + toKobo(s.product.price?.amount ?? 0), 0);
  const done = added?.pieces === pieces;
  if (outfit.length === 0) return null;

  const buy = async () => {
    setAsking(false);
    try {
      const { refused } = await add(
        ready.map((s) => ({ variantId: idOf(s) })),
        'ensure',
      );
      const note =
        refused.length > 0 ? refused.map((r) => `${r.name} was left out. ${r.reason}`).join(' ') : 'Everything is in your cart.';
      setAdded({ pieces, note });
    } catch {
      // The store keeps the message, and it is shown below.
    }
  };

  return (
    <div className={styles.bar} data-plain={plain}>
      <div className={styles.total}>
        <p>
          {ready.length} {ready.length === 1 ? 'piece' : 'pieces'}
          {missing.length > 0 && `, ${missing.length} sold out`}
        </p>
        <b className="numeric">{formatKobo(total)}</b>
      </div>
      {done ? (
        <ButtonLink href="/cart" tone="accent" icon="check">
          See your cart
        </ButtonLink>
      ) : (
        <Button
          icon="cart"
          disabled={busy !== null || ready.length === 0}
          onClick={() => (missing.length > 0 ? setAsking(true) : void buy())}
        >
          {busy === 'all' ? 'Adding…' : 'Add outfit to cart'}
        </Button>
      )}
      <p role="status" className={failure && !done ? styles.failure : styles.note}>
        {done ? added.note : failure}
      </p>
      {asking && (
        <Dialog
          title="Add the rest?"
          onClose={() => setAsking(false)}
          actions={
            <>
              <Button onClick={() => void buy()}>
                Add {ready.length} {ready.length === 1 ? 'piece' : 'pieces'}
              </Button>
              <Button tone="secondary" onClick={() => setAsking(false)}>
                Go back
              </Button>
            </>
          }
        >
          <p>
            {missing.map(named).join(' and ')} {missing.length > 1 ? 'are' : 'is'} sold out. The other {ready.length} can go in
            your cart for {formatKobo(total)}.
          </p>
        </Dialog>
      )}
    </div>
  );
}
