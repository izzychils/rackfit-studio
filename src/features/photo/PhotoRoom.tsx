import Image from 'next/image';
import type { Selection } from '@/domain/catalog/catalog';
import { RoomTabs } from '@/features/fitting/RoomTabs';
import { ColorPicker } from '@/features/product/ColorPicker';
import { stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { PieceSwitcher, useDocked } from '@/features/wardrobe/PieceSwitcher';
import { PhotoFlow } from './PhotoFlow';
import styles from './PhotoRoom.module.css';
import { toTryOnPiece } from './piece';

/** The studio's mirror: one piece, tried on the shopper's own photo. */
export function PhotoRoom({ selection }: { selection: Selection }) {
  const { product, colorway } = selection;
  const { enterRoom, selectColor } = useStudio.getState();
  const docked = useDocked();
  return (
    <div className={styles.room}>
      {docked && <PieceSwitcher selection={selection} photo />}
      <RoomTabs product={product} />
      {!docked && <PieceSwitcher selection={selection} photo folded />}
      <div className={styles.title}>
        <Image src={stillPath(product, colorway)} alt="" width={160} height={160} sizes="80px" />
        <div>
          <h1>{product.name}</h1>
          <p>{colorway.label}</p>
        </div>
        <ColorPicker product={product} value={colorway.id} onChange={selectColor} />
      </div>
      <PhotoFlow piece={toTryOnPiece(selection)} onAvatar={() => enterRoom('avatar')} />
    </div>
  );
}
