import { useId, useState } from 'react';
import { Segments, Slider } from '@/components/controls';
import { MORPHS, PRESET_IDS, PRESETS, SKIN_TONES, type AvatarProfile, type Morph } from '@/domain/avatar/profile';
import { FIT_POINT_INFO } from '@/domain/measurements';
import { useStudio, volumeOf } from '@/features/studio/store';
import styles from './BodyControls.module.css';

const LABEL: Record<Morph, string> = { chest: 'Chest or bust', waist: 'Waist', hip: 'Hip and seat', shoulder: 'Shoulder' };
/** Wider than the avatar can show. A real measurement is always accepted. */
const ACCEPTED: Record<Morph, readonly [number, number]> = {
  chest: [60, 180],
  waist: [50, 180],
  hip: [60, 190],
  shoulder: [28, 65],
};

export function BodyControls({ profile }: { profile: AvatarProfile }) {
  const { setPreset, setVolume, setSkinTone } = useStudio.getState();
  const volume = volumeOf(profile);
  const id = useId();
  return (
    <div className={styles.body}>
      <h2>Body</h2>
      <Segments
        name="preset"
        legend="Starting shape"
        options={PRESET_IDS.map((p) => ({ value: p, label: PRESETS[p].label }))}
        value={profile.presetId}
        onChange={setPreset}
      />

      <div className={styles.volume}>
        <label htmlFor={`${id}-volume`}>Body volume</label>
        <Slider
          id={`${id}-volume`}
          label="Body volume"
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          valueText={`Chest ${profile.dimensions.chest}, waist ${profile.dimensions.waist}, hip ${profile.dimensions.hip} centimetres`}
          onChange={(v) => setVolume(v / 100)}
        />
      </div>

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

      <div className={styles.measures}>
        <h3>Measurements</h3>
        <p>Slide to change the avatar. To use your own measurement, type it and press Enter. Nothing here leaves your device.</p>
        {MORPHS.map((m) => (
          <MeasureRow key={`${profile.presetId}-${m}`} morph={m} profile={profile} />
        ))}
      </div>
    </div>
  );
}

function MeasureRow({ morph, profile }: { morph: Morph; profile: AvatarProfile }) {
  const setBody = useStudio((s) => s.setBody);
  const id = useId();
  const cm = profile.dimensions[morph];
  const measured = profile.measured.includes(morph);
  const [draft, setDraft] = useState<string | null>(null);
  const [min, max] = PRESETS[profile.presetId].range[morph];
  const [low, high] = ACCEPTED[morph];
  const typed = draft === null ? null : Number(draft);
  const invalid = draft !== null && draft !== '' && (typed === null || !(typed >= low && typed <= high));

  const type = (text: string) => {
    const clean = text.replace(',', '.').replace(/[^\d.]/g, '');
    setDraft(clean);
    const value = Number(clean);
    if (clean !== '' && value >= low && value <= high) setBody(morph, Math.round(value * 10) / 10, 'measured');
  };

  return (
    <div className={styles.measure} data-measured={measured}>
      <label htmlFor={id}>
        {LABEL[morph]}
        {measured && <span>yours</span>}
      </label>
      <Slider
        label={`${LABEL[morph]} on the avatar`}
        min={min}
        max={max}
        value={cm}
        valueText={`${cm} centimetres`}
        onChange={(v) => {
          setDraft(null);
          setBody(morph, v, 'slider');
        }}
      />
      <span className={styles.field}>
        <input
          id={id}
          className="numeric"
          inputMode="decimal"
          autoComplete="off"
          value={draft ?? String(cm)}
          aria-invalid={invalid}
          aria-describedby={`${id}-where`}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => setDraft(null)}
          // The number shown may already be right. Enter claims it.
          onKeyDown={(e) => e.key === 'Enter' && type(e.currentTarget.value)}
          onChange={(e) => type(e.currentTarget.value)}
        />
        cm
      </span>
      <p id={`${id}-where`} className={invalid ? styles.error : 'sr-only'}>
        {invalid ? `Enter ${low} to ${high} cm.` : FIT_POINT_INFO[morph].where}
      </p>
    </div>
  );
}
