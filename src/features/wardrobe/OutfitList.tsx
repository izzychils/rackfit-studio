import Image from 'next/image';
import Link from 'next/link';
import { Price } from '@/components/product/Price';
import { Icon, Switch } from '@/components/ui';
import { catalog } from '@/content';
import { conflictsWith, PLACE_LABEL, placeOf, PLACES } from '@/domain/catalog/kinds';
import { stockOf } from '@/features/cart/stock';
import { StockNote } from '@/features/cart/StockNote';
import { useOutfit } from '@/features/studio/companions';
import { openCategories, stillPath } from '@/features/studio/pieces';
import { lookOn, useStudio } from '@/features/studio/store';
import styles from './OutfitList.module.css';
import { CATEGORY_OF, usePicker } from './picker';

/** Everything the mannequin has on, with a price each. Press a piece to work on it, or take it off. */
export function OutfitList() {
  const styled = useStudio((s) => s.styled);
  const outfit = useOutfit();
  const look = useStudio(lookOn);
  const own = useStudio((s) => s.own);
  const { setStyled, swap, takeOff, putOwnBack } = useStudio.getState();
  const current = outfit[0]?.product.id ?? '';
  const used = outfit.map((s) => placeOf(s.product));
  const open = openCategories();
  const free = PLACES.filter(
    (p) => !used.includes(p) && !conflictsWith(p).some((c) => used.includes(c)) && open.includes(CATEGORY_OF[p]),
  );
  return (
    <section className={styles.outfit} aria-labelledby="outfit-title">
      <div className={styles.head}>
        <h2 id="outfit-title">Your outfit</h2>
        <Switch checked={styled} onChange={setStyled}>
          Whole outfit
        </Switch>
      </div>
      {(look || own) && (
        <div className={styles.look}>
          {look && (
            <p>
              <Link href={`/lookbook/${look.id}`}>{look.title}</Link>, just as it is in the lookbook
            </p>
          )}
          {own && (
            <button type="button" onClick={putOwnBack}>
              <Icon name="undo" size={15} />
              Put my own outfit back
            </button>
          )}
        </div>
      )}
      <ul>
        {outfit.map((piece, i) => {
          const { product, colorway, size } = piece;
          return (
            <li key={product.id} data-current={i === 0}>
              <button
                type="button"
                className={styles.piece}
                aria-current={i === 0 || undefined}
                // The house may dress the mannequin in something the seller has stopped selling.
                disabled={i === 0 || !catalog.find(product.id)}
                onClick={() => swap({ productId: product.id, colorId: colorway.id, sizeId: size.id })}
              >
                <Image src={stillPath(product, colorway)} alt="" width={88} height={88} sizes="44px" />
                <span>
                  <strong>{product.name}</strong>
                  {colorway.label}
                  {product.sizes.length > 1 && `, ${size.label}`}
                  <small>
                    <Price price={product.price} brief /> <StockNote left={stockOf(piece)} />
                  </small>
                </span>
              </button>
              {i > 0 && (
                <button
                  type="button"
                  className={styles.off}
                  aria-label={`Take off ${product.name}`}
                  title="Take it off"
                  onClick={() => takeOff(placeOf(product))}
                >
                  <Icon name="close" size={16} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {styled && free.length > 0 && (
        <div className={styles.free} role="group" aria-label="Add to the outfit">
          {free.map((place) => (
            <button
              key={place}
              type="button"
              onClick={() => {
                usePicker.getState().look(current, CATEGORY_OF[place], place);
                document.getElementById('piece-switcher')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
              }}
            >
              <Icon name="plus" size={14} />
              {PLACE_LABEL[place]}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
