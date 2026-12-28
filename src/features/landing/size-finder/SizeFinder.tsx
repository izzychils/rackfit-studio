'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useMemo, useState } from 'react';
import { LiveStage } from '@/components/stage/LiveStage';
import { ButtonLink, Segments, Slider } from '@/components/ui';
import { glanceAt, nearest } from '@/domain/fit/glance';
import { SOURCE, sourceOf } from '@/domain/fit/trust';
import { FIT_POINT_INFO, formatLength as length, type Unit } from '@/domain/measurements';
import { useStudio } from '@/features/studio/store';
import { bodyFor, CHEST_MAX, CHEST_MIN, CHEST_START, JACKET } from './body';
import { RoomBars } from './RoomBars';
import styles from './SizeFinder.module.css';
import { SizePicker } from './SizePicker';
import { explain, headline } from './words';

const FinderScene = dynamic(() => import('./FinderScene'), { ssr: false });
const FinderDrawn = dynamic(() => import('./FinderDrawn'), { ssr: false });
const UNITS = [
  { value: 'cm', label: 'cm' },
  { value: 'in', label: 'in' },
] as const satisfies readonly { value: Unit; label: string }[];
const { title: SOURCE_TITLE, text: SOURCE_TEXT } = SOURCE[sourceOf(JACKET)];
const LONGEST = Math.max(CHEST_MAX, ...JACKET.sizes.map((s) => s.garment.chest ?? 0));

/** Set your chest, see which size of one jacket suits it, and see it worn. */
export function SizeFinder() {
  const [chest, setChest] = useState(CHEST_START);
  // Nothing picked means: keep showing the best size as the slider moves.
  const [picked, setPicked] = useState<string | null>(null);
  const [unit, setUnit] = useState<Unit>('cm');
  const sizes = useMemo(() => glanceAt(JACKET, 'chest', chest), [chest]);
  const best = nearest(sizes, JACKET, 'chest')!;
  const size = sizes.find((s) => s.sizeId === picked) ?? best;
  const other = size.sizeId === best.sizeId ? (sizes[sizes.indexOf(size) + 1] ?? sizes[sizes.indexOf(size) - 1]!) : best;

  return (
    <div className={styles.finder}>
      <div className={styles.controls}>
        <h2 className="display">
          Which size is <em>yours?</em>
        </h2>
        <p className={styles.lead}>Set your chest size. The mannequin takes your shape and puts on the size that suits it.</p>

        <div className={styles.chest}>
          <div>
            <label htmlFor="finder-chest">Your chest</label>
            <Segments name="finder-unit" legend="Unit" options={UNITS} value={unit} onChange={setUnit} />
            {/* The slider says its own value aloud. */}
            <b className="numeric" aria-hidden>
              {length(chest, unit)}
            </b>
          </div>
          <Slider
            id="finder-chest"
            label="Your chest"
            min={CHEST_MIN}
            max={CHEST_MAX}
            value={chest}
            valueText={length(chest, unit)}
            onChange={(cm) => {
              setChest(cm);
              setPicked(null);
            }}
          />
          <p>Measure {FIT_POINT_INFO.chest.where.toLowerCase()}. Not sure? Leave it where it is.</p>
        </div>

        <SizePicker sizes={sizes} value={size.sizeId} onChange={setPicked} />

        <div className={styles.answer}>
          <p role="status">
            <strong>{headline(size)}</strong> {explain(size, unit)}
          </p>
          <RoomBars chest={chest} size={size} longest={LONGEST} unit={unit} />
        </div>

        <div className={styles.next}>
          <ButtonLink
            href={`/studio?item=${JACKET.id}&room=avatar&size=${size.sizeId}&vs=${other.sizeId}`}
            trailing="arrow"
            onClick={() => useStudio.getState().wearBody(bodyFor(chest))}
          >
            Compare {size.label} and {other.label} side by side
          </ButtonLink>
          <p>
            This looks at the chest. The studio also checks shoulders and waist. {SOURCE_TITLE} {SOURCE_TEXT}
          </p>
        </div>
      </div>

      <LiveStage
        className={styles.stage}
        start={0.3}
        picture={
          <Image
            src="/assets/looks/soft-landing.png"
            alt={`${JACKET.name} on a mannequin`}
            fill
            sizes="(min-width: 960px) 45vw, 100vw"
            className={styles.still}
          />
        }
        over={(ready) => (
          <>
            <p className={styles.tag}>
              {/* The picture that stands in at first is always the M, so it does not claim to be anything else. */}
              {ready ? `Size ${size.label} on a ${length(chest, unit)} chest` : `${JACKET.name}, size M`}
            </p>
            {ready && size.glance === 'too-small' && (
              <p className={styles.refused}>Shown stretched. The real {size.label} would not close.</p>
            )}
          </>
        )}
        drawn={(controls) => <FinderDrawn chest={chest} sizeId={size.sizeId} {...controls} />}
      >
        {(controls) => <FinderScene chest={chest} sizeId={size.sizeId} {...controls} />}
      </LiveStage>
    </div>
  );
}
