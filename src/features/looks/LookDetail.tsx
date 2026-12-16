import Image from 'next/image';
import Link from 'next/link';
import { Breadcrumbs, ButtonLink } from '@/components/ui';
import { LOOKS, type Look } from '@/content/outfits';
import { formatPrice } from '@/domain/catalog/price';
import { stillPath } from '@/features/studio/pieces';
import styles from './LookDetail.module.css';
import { LookStage } from './LookStage';
import { lookOutfit } from './wear';

export function LookDetail({ look }: { look: Look }) {
  const outfit = lookOutfit(look);
  const total = outfit.reduce((sum, s) => sum + s.product.price.amount, 0);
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
          {outfit.map(({ product, colorway }) => (
            <li key={product.id}>
              <Image src={stillPath(product, colorway)} alt="" width={120} height={120} />
              <div>
                <Link href={`/shop/${product.id}?color=${colorway.id}`}>{product.name}</Link>
                <p>{colorway.label}</p>
              </div>
              <span className="numeric">{formatPrice(product.price)}</span>
            </li>
          ))}
        </ul>
        <p className={styles.total}>
          Whole look <strong className="numeric">{formatPrice({ amount: total, currency: 'USD', placeholder: true })}</strong>
        </p>
        <ButtonLink href={`/lookbook/${next.id}`} tone="secondary" trailing="arrow">
          Next: {next.title}
        </ButtonLink>
      </div>
    </div>
  );
}
