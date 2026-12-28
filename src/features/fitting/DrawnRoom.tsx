import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui';
import type { AvatarProfile } from '@/domain/avatar/profile';
import type { Selection } from '@/domain/catalog/catalog';
import { useCompanions } from '@/features/studio/companions';
import { stillPath } from '@/features/studio/pieces';
import styles from './AvatarRoom.module.css';
import { useDressed } from './dressed';

const AvatarDrawn = dynamic(() => import('./scene/AvatarDrawn'), { ssr: false });

interface DrawnRoomProps {
  selection: Selection;
  profile: AvatarProfile;
  sizeIds: readonly string[];
}

/** The mannequin where there is no 3D. If even that will not load, the piece itself is shown with a way to try again. */
export function DrawnRoom(props: DrawnRoomProps) {
  const companions = useCompanions();
  const [failed, setFailed] = useState(false);
  const dressed = useDressed((s) => s.dressed);
  const { product, colorway } = props.selection;
  const still = stillPath(product, colorway);
  if (!failed)
    return (
      <>
        {/* Fetching and drawing a figure takes an old phone a few seconds. The piece itself is there at once. */}
        {!dressed && <Image className={styles.meanwhile} src={still} alt="" width={640} height={640} loading="eager" />}
        <AvatarDrawn
          {...props}
          companions={companions}
          onFail={() => {
            setFailed(true);
            // Nothing is on its way any more, so nothing should say that it is.
            useDressed.setState({ dressed: true, waiting: 0 });
          }}
        />
      </>
    );
  return (
    <div className={styles.lost}>
      <Image src={still} alt={`${product.name} in ${colorway.label}`} width={640} height={640} />
      <p>The mannequin did not load. The sizes and measurements still work.</p>
      <Button tone="secondary" size="small" onClick={() => setFailed(false)}>
        Try again
      </Button>
    </div>
  );
}
