import { useId } from 'react';
import { Button, Segments, Slider } from '@/components/ui';
import { bodyValue, BUILDS, buildOf, PRESET_IDS, PRESETS, SKIN_TONES, type AvatarProfile } from '@/domain/avatar/profile';
import type { FitResult } from '@/domain/fit/engine';
import { formatLength, UNITS, type FitPoint } from '@/domain/measurements';
import { useStudio, volumeOf } from '@/features/studio/store';
import styles from './BodyCard.module.css';
import { BodyChart } from './BodyChart';

interface BodyCardProps {
  profile: AvatarProfile;
  /** The size being worn, and the one beside it. Empty for shoes and hats. */
  results: readonly FitResult[];
  active: FitPoint | null;
  onPick: (point: FitPoint | null) => void;
}

/** The body and its numbers. The chart is right under the slider, so both can be seen at once. */
export function BodyCard({ profile, results, active, onPick }: BodyCardProps) {
  const { setPreset, setBuild, setVolume, setSkinTone, setUnit, resetBody } = useStudio.getState();
  const unit = useStudio((s) => s.unit);
  const id = useId();
  const says = (point: 'chest' | 'waist' | 'hip') => formatLength(bodyValue(profile, point), unit);
  return (
    <section className={styles.body} aria-labelledby={`${id}-title`}>
      <div className={styles.head}>
        <h2 id={`${id}-title`}>Your body</h2>
        <Segments
          name="unit"
          legend="Units"
          options={UNITS.map((u) => ({ value: u, label: u }))}
          value={unit}
          onChange={setUnit}
        />
      </div>

      <div className={styles.shapes}>
        <Segments
          name="preset"
          legend="Mannequin"
          options={PRESET_IDS.map((p) => ({ value: p, label: PRESETS[p].label }))}
          value={profile.presetId}
          onChange={setPreset}
        />
        <Segments
          name="build"
          legend="Starting shape"
          options={BUILDS.map((b) => ({ value: b.id, label: b.label }))}
          value={buildOf(profile)}
          onChange={setBuild}
        />
      </div>

      <div className={styles.volume}>
        <label htmlFor={`${id}-volume`}>Body volume</label>
        <Slider
          id={`${id}-volume`}
          label="Body volume"
          min={0}
          max={100}
          value={Math.round(volumeOf(profile) * 100)}
          valueText={`Chest ${says('chest')}, waist ${says('waist')}, hip ${says('hip')}`}
          onChange={(v) => setVolume(v / 100)}
        />
      </div>

      <BodyChart profile={profile} results={results} unit={unit} active={active} onPick={onPick} />

      <div className={styles.foot}>
        <fieldset className={styles.tones}>
          <legend>Mannequin finish</legend>
          <div>
            {SKIN_TONES.map((t) => (
              <label key={t.id} title={t.label}>
                <input
                  type="radio"
                  name="tone"
                  value={t.id}
                  checked={t.id === profile.skinToneId}
                  onChange={() => setSkinTone(t.id)}
                />
                <span style={{ background: t.hex }} />
                <span className="sr-only">{t.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Button tone="secondary" size="small" icon="undo" onClick={resetBody}>
          Reset the body
        </Button>
      </div>
      <p className={styles.note}>
        Slim, Regular and Plus are only places to start. Your numbers are kept on this device, and in your account if you sign in.
        They are never put in a link.
      </p>
    </section>
  );
}
