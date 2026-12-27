import { Slider } from '@/components/ui';
import { bodyValue, BODY_POINTS, buildOf, BUILDS, type AvatarProfile } from '@/domain/avatar/profile';
import { formatLength } from '@/domain/measurements';
import { useStudio, volumeOf } from '@/features/studio/store';
import { BODY_LABEL } from './BodyRow';
import styles from './LiveMeasures.module.css';

/** The body's numbers beside the mannequin, right under the slider that changes them. */
export function LiveMeasures({ profile, crowded }: { profile: AvatarProfile; crowded: boolean }) {
  const unit = useStudio((s) => s.unit);
  const build = BUILDS.find((b) => b.id === buildOf(profile))?.label ?? 'Custom';
  return (
    <div className={styles.live} data-crowded={crowded}>
      <p>
        Body volume <b>{build}</b>
      </p>
      <Slider
        label="Body volume, beside the mannequin"
        min={0}
        max={100}
        value={Math.round(volumeOf(profile) * 100)}
        valueText={build}
        onChange={(v) => useStudio.getState().setVolume(v / 100)}
      />
      <dl>
        {BODY_POINTS.map((point) => (
          <div key={point} data-point={point}>
            <dt>{BODY_LABEL[point]}</dt>
            <dd className="numeric">{formatLength(bodyValue(profile, point), unit)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
