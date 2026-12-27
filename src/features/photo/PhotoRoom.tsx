import Image from 'next/image';
import type { Selection } from '@/domain/catalog/catalog';
import { RoomTabs } from '@/features/fitting/RoomTabs';
import { OutfitBar } from '@/features/cart/OutfitBar';
import { ColorPicker } from '@/features/product/ColorPicker';
import { useChosen } from '@/features/studio/companions';
import { stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { PieceSwitcher, useDocked } from '@/features/wardrobe/PieceSwitcher';
import { PhotoFlow } from './PhotoFlow';
import styles from './PhotoRoom.module.css';
import { toTryOnPiece } from './piece';

/** The studio's mirror: what the shopper has chosen, on their own photo. */
export function PhotoRoom({ selection }: { selection: Selection }) {
  const { product, colorway } = selection;
  const { enterRoom, selectColor } = useStudio.getState();
  const docked = useDocked();
  const outfit = useChosen();
  return (
    <div className={styles.room}>
      {docked && <PieceSwitcher selection={selection} />}
      <RoomTabs />
      {!docked && <PieceSwitcher selection={selection} folded />}
      <div className={styles.title}>
        <Image src={stillPath(product, colorway)} alt="" width={160} height={160} sizes="80px" />
        <div>
          <h1>{product.name}</h1>
          <p>{colorway.label}</p>
        </div>
        <ColorPicker product={product} value={colorway.id} onChange={selectColor} />
      </div>
      <PhotoFlow piece={toTryOnPiece(selection)} outfit={outfit} onAvatar={() => enterRoom('avatar')} />
      <OutfitBar pieces={outfit} plain />
    </div>
  );
}
