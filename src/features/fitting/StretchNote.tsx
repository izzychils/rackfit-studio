import type { Morph } from '@/domain/avatar/profile';
import type { Preview } from '@/domain/catalog/assets';
import styles from './AvatarRoom.module.css';

const PLACE: Record<Morph, string> = { chest: 'chest', waist: 'waist', hip: 'hip', shoulder: 'shoulders' };

const list = (morphs: readonly Morph[]) => morphs.map((m) => PLACE[m]).join(' and ');

/** Says so when the picture is not what the real thing would do. */
export function StretchNote({ preview }: { preview: Preview }) {
  if (!preview.available) return <p className={styles.note}>No picture of this size yet</p>;
  const { stretched, outside } = preview;
  if (stretched.length > 0)
    return (
      <p className={styles.note}>
        Too small {stretched.length > 2 ? 'for this body' : `at the ${list(stretched)}`}, shown stretched
      </p>
    );
  if (outside.length > 0) return <p className={styles.note}>The mannequin stops short of your {list(outside)}</p>;
  return null;
}
