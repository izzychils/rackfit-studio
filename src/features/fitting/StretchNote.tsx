import type { Morph } from '@/domain/avatar/profile';
import type { Preview } from '@/domain/catalog/assets';
import type { OverallVerdict } from '@/domain/fit/engine';
import styles from './AvatarRoom.module.css';

const PLACE: Record<Morph, string> = { chest: 'chest', waist: 'waist', hip: 'hips', shoulder: 'shoulders' };

const list = (morphs: readonly Morph[]) => morphs.map((m) => PLACE[m]).join(' and ');

/** Says so when the picture is not what the real thing would do. */
export function StretchNote({ preview, overall }: { preview: Preview; overall: OverallVerdict }) {
  if (!preview.available) return <p className={styles.note}>No picture of this size yet</p>;
  const { stretched, outside } = preview;
  const where = stretched.length > 2 ? 'for this body' : `at the ${list(stretched)}`;
  if (overall === 'too-small')
    return (
      <p className={styles.note}>
        <b>May not fit.</b> {stretched.length > 0 ? `Too small ${where}. The picture is stretched.` : 'See why below.'}
      </p>
    );
  if (stretched.length > 0) return <p className={styles.note}>The picture is stretched {where.replace('for', 'to go on')}</p>;
  if (outside.length > 0) return <p className={styles.note}>The mannequin stops short of your {list(outside)}</p>;
  return null;
}
