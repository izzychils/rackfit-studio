import { useEffect, useRef, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import { printingSchema, type Printing } from '@/domain/shop/contract';
import { formatKobo, toKobo } from '@/domain/shop/money';
import { variantId } from '@/domain/shop/variant';
import { callShop } from '@/features/cart/api';
import { useStockLeft } from '@/features/cart/stock';
import { StockNote } from '@/features/cart/StockNote';
import { useCartStore } from '@/features/cart/store';
import { SizePicker } from '@/features/product/SizePicker';
import styles from './BuyTee.module.css';
import type { Sheets } from './draft';
import { finish, uploadDesign } from './finish';
import type { Artboard } from './use-artboard';

interface BuyTeeProps {
  artboard: Artboard;
  selection: Selection;
  onSize: (sizeId: string) => void;
}

/** From drawing to cart: a size, a promise about the artwork, and the whole price. */
export function BuyTee({ artboard, selection, onSize }: BuyTeeProps) {
  const { product, colorway, size } = selection;
  const [printing, setPrinting] = useState<Printing | null>(null);
  const [mayUse, setMayUse] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<{ ok: boolean; text: string } | null>(null);
  /** The version saved last, so the same drawing is not saved twice. */
  const saved = useRef<{ drawing: string; id: string } | null>(null);
  const add = useCartStore((s) => s.add);
  const left = useStockLeft()(selection);
  useEffect(() => {
    callShop(`/designs?product=${product.id}`, printingSchema).then(setPrinting, () => setPrinting(null));
  }, [product.id]);

  const buy = async () => {
    setBusy(true);
    setReply(null);
    try {
      const sheets: Sheets = artboard.sheets();
      const finished = await finish(sheets);
      if (finished.outside.length > 0) {
        const where = finished.outside.join(' and ');
        return setReply({ ok: false, text: `Something on the ${where} is outside the dashed box. Move it inside first.` });
      }
      const drawing = JSON.stringify([sheets, colorway.id]);
      if (saved.current?.drawing !== drawing) {
        const parentId = saved.current?.id ?? null;
        const { id } = await uploadDesign({ finished, productId: product.id, parentId, color: colorway.hex });
        saved.current = { drawing, id };
      }
      const id = variantId({ productId: product.id, colorId: colorway.id, sizeId: size.id });
      const { refused } = await add([{ variantId: id, designId: saved.current!.id }]);
      setReply(refused[0] ? { ok: false, text: refused[0].reason } : { ok: true, text: 'Your printed tee is in the cart.' });
    } catch (error) {
      setReply({ ok: false, text: (error as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const teeKobo = toKobo(product.price?.amount ?? 0);
  return (
    <section className={styles.buy} aria-labelledby="buy-title">
      <div className={styles.head}>
        <h2 id="buy-title">Have it printed</h2>
        <p>
          <b className="numeric">{formatKobo(teeKobo + (printing?.feeKobo ?? 0))}</b>
          {printing && (
            <span>
              {formatKobo(teeKobo)} for the tee, {formatKobo(printing.feeKobo)} for printing
            </span>
          )}
        </p>
      </div>
      <div className={styles.size}>
        <SizePicker product={product} value={size.id} onChange={onSize} />
        <StockNote left={left} />
      </div>
      <p className={styles.quiet}>
        The design keeps its place on every size.
        {printing &&
          printing.days > 0 &&
          ` Printing adds ${printing.days} working ${printing.days === 1 ? 'day' : 'days'} to delivery.`}
      </p>
      <label className={styles.check}>
        <input type="checkbox" checked={mayUse} onChange={(e) => setMayUse(e.currentTarget.checked)} />
        <span>I made this artwork, or I am allowed to use it.</span>
      </label>
      <Button
        size="large"
        block
        icon="cart"
        disabled={!mayUse || busy || !artboard.ready || !printing || left === 0 || artboard.empty}
        onClick={() => void buy()}
      >
        {busy ? 'Saving your design…' : left === 0 ? 'Sold out in this size' : 'Add to cart'}
      </Button>
      <p role="status" className={styles.reply} data-ok={reply?.ok ?? true}>
        {reply?.text}
      </p>
      {reply?.ok && (
        <ButtonLink href="/cart" tone="secondary" block trailing="arrow">
          See your cart
        </ButtonLink>
      )}
    </section>
  );
}
