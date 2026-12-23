import Image from 'next/image';
import { Icon, Switch } from '@/components/ui';
import { catalog } from '@/content';
import { placeOf } from '@/domain/catalog/kinds';
import { useCompanions } from '@/features/studio/companions';
import { stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import styles from './OutfitList.module.css';

/** What else the mannequin has on. Press a piece to work on it, or take it off. */
export function OutfitList() {
  const styled = useStudio((s) => s.styled);
  const companions = useCompanions();
  const { setStyled, swap, takeOff } = useStudio.getState();
  return (
    <div className={styles.outfit}>
      <Switch checked={styled} onChange={setStyled}>
        Dress the whole outfit
      </Switch>
      {companions.length > 0 && (
        <ul>
          {companions.map(({ product, colorway, size }) => (
            <li key={product.id}>
              <button
                type="button"
                className={styles.piece}
                // The house may dress the mannequin in something the seller has stopped selling.
                disabled={!catalog.find(product.id)}
                onClick={() => swap({ productId: product.id, colorId: colorway.id, sizeId: size.id })}
              >
                <Image src={stillPath(product, colorway)} alt="" width={88} height={88} sizes="44px" />
                <span>
                  <strong>{product.name}</strong>
                  {colorway.label}
                  {product.sizes.length > 1 && product.modes.includes('fit') && `, ${size.label}`}
                </span>
              </button>
              <button
                type="button"
                className={styles.off}
                aria-label={`Take off ${product.name}`}
                title="Take it off"
                onClick={() => takeOff(placeOf(product.asset.kind))}
              >
                <Icon name="close" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
