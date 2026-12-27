import type { SizeGlance } from '@/domain/fit/glance';
import styles from './RoomBars.module.css';
import { formatLength as length, type Unit } from '@/domain/measurements';

interface RoomBarsProps {
  chest: number;
  size: SizeGlance;
  /** The longest bar there can be, so bars never change scale. */
  longest: number;
  unit: Unit;
}

/** You and the jacket as two lengths. What sticks out past you is the room. */
export function RoomBars({ chest, size, longest, unit }: RoomBarsProps) {
  const share = (cm: number) => `${(cm / longest) * 100}%`;
  const short = size.roomCm < 0;
  return (
    <div className={styles.bars} aria-hidden>
      <div className={styles.row}>
        <span>You</span>
        <i className={styles.track}>
          <i className={styles.you} style={{ width: share(chest) }} />
        </i>
        <b className="numeric">{length(chest, unit)}</b>
      </div>
      <div className={styles.row}>
        <span>Size {size.label}</span>
        <i className={styles.track}>
          <i className={styles.cloth} style={{ width: share(Math.min(chest, size.garmentCm)) }} />
          <i className={short ? styles.missing : styles.room} style={{ width: share(Math.abs(size.roomCm)) }} />
        </i>
        <b className="numeric">{length(size.garmentCm, unit)}</b>
      </div>
      <p>
        <i className={short ? styles.missing : styles.room} /> {short ? 'What is missing' : 'Room to move'}
      </p>
    </div>
  );
}
