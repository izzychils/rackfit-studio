import Image from 'next/image';
import Link from 'next/link';
import { Price } from '@/components/product/Price';
import { Badge, Breadcrumbs, ButtonLink } from '@/components/ui';
import { catalog } from '@/content';
import { LOOKS, type Look } from '@/content/outfits';
import { totalPrice } from '@/domain/catalog/price';
import { stillPath } from '@/features/studio/pieces';
import styles from './LookDetail.module.css';
import { LookStage } from './LookStage';
import { lookOutfit } from './wear';
import { WearLook } from './WearLook';

export function LookDetail({ look }: { look: Look }) {
  const outfit = lookOutfit(look);
  // The mannequin always wears the whole look. The shop may not sell all of it.
  const pieces = outfit.map((worn) => {
    const sold = catalog.resolve({ productId: worn.product.id, colorId: worn.colorway.id });
    const same = sold?.colorway.id === worn.colorway.id && sold.colorway.available;
    return { ...(sold ?? worn), colorway: worn.colorway, sold: Boolean(sold), same };
  });
  // The same sum the studio makes: only what can be bought, in the colour that is shown.
  const total = totalPrice(pieces.filter((p) => p.same).map((p) => p.product.price));
  const next = LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length]!;
  return (
    <div className={styles.page}>
      <div className={styles.stage} style={{ background: look.tone }}>
        <LookStage look={look} priority className={styles.figure!} />
      </div>
      <div className={styles.info}>
        <Breadcrumbs trail={[{ label: 'Lookbook', href: '/lookbook' }]} here={look.title} />
        <h1 className="display">{look.title}</h1>
        <p className={styles.note}>{look.note}</p>
        <ul className={styles.pieces}>
          {pieces.map(({ product, colorway, sold, same }) => (
            <li key={product.id}>
              <Image src={stillPath(product, colorway)} alt="" width={120} height={120} />
              <div>
                {sold ? (
                  <Link href={`/shop/${product.id}?color=${colorway.id}`}>{product.name}</Link>
                ) : (
                  <strong>{product.name}</strong>
                )}
                <p>{same || !sold ? colorway.label : `${colorway.label} is out of stock`}</p>
              </div>
              <span className="numeric">{sold ? <Price price={product.price} brief /> : <Badge>Not in the shop</Badge>}</span>
            </li>
          ))}
        </ul>
        {total && (
          <p className={styles.total}>
            {pieces.every((p) => p.same) ? 'Whole look' : 'Everything in the shop'}{' '}
            <strong className="numeric">
              <Price price={total} />
            </strong>
          </p>
        )}
        <div className={styles.actions}>
          <WearLook lookId={look.id} />
          <ButtonLink href={`/lookbook/${next.id}`} tone="secondary" trailing="arrow">
            Next: {next.title}
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
