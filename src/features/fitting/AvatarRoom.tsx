import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Segments, Switch } from '@/components/ui';
import manifest from '@/content/asset-manifest.json';
import { bodyMeasurements, isMeasured, MORPHS, PRESETS, type AvatarProfile } from '@/domain/avatar/profile';
import { previewAvailability, type AssetManifest, type PreviewAvailability } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { compareSizes, evaluateFit, recommendSize } from '@/domain/fit/engine';
import type { FitPoint } from '@/domain/measurements';
import { ColorPicker } from '@/features/product/ColorPicker';
import { useReportInset } from '@/features/studio/insets';
import { panelEdge } from '@/features/studio/panel-edge';
import { stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable, viewAt, type View } from '@/features/studio/turntable';
import styles from './AvatarRoom.module.css';
import { BodyControls } from './BodyControls';
import { FitReport } from './FitReport';
import { onPins } from './pins';
import { RoomTabs } from './RoomTabs';

const assets = manifest as unknown as AssetManifest;

const VIEWS: readonly { value: View; label: string }[] = [
  { value: 'front', label: 'Front' },
  { value: 'side', label: 'Side' },
  { value: 'back', label: 'Back' },
];

export function AvatarRoom({ selection }: { selection: Selection }) {
  const { product, colorway, size } = selection;
  const ref = useReportInset<HTMLElement>('fitting', panelEdge);
  const profile = useStudio((s) => s.profile);
  const display = useStudio((s) => s.display);
  const styled = useStudio((s) => s.styled);
  const compareSizeId = useStudio((s) => s.compareSizeId);
  const [active, setActive] = useState<FitPoint | null>(null);
  const comparable = product.modes.includes('fit');
  const other = comparable ? product.sizes.find((s) => s.id === compareSizeId) : undefined;

  const body = useMemo(() => bodyMeasurements(profile), [profile]);
  const comparison = useMemo(() => (other ? compareSizes(product, size, other, body) : null), [product, size, other, body]);
  const results = comparison ? [comparison.a, comparison.b] : comparable ? [evaluateFit(product, size, body)] : [];
  const suggestion = comparable ? recommendSize(product, body, (p) => isMeasured(profile, p)) : null;
  const shown = other ? [size, other] : [size];

  return (
    <>
      {display === '3d' ? (
        <div className={styles.stage}>
          <div className={styles.slots} data-count={shown.length}>
            {shown.map((s, i) => (
              <div key={i} className={styles.slot}>
                <Unavailable
                  availability={comparable ? previewAvailability(assets, product, s.id, profile) : null}
                  profile={profile}
                />
                {comparable && (
                  <p className={styles.sizeLabel} data-side={i === 0 ? 'a' : 'b'}>
                    {s.label}
                  </p>
                )}
              </div>
            ))}
          </div>
          {results.length > 0 && (
            <Pins points={results[0]!.points.map((p) => p.point)} count={shown.length} active={active} onPick={setActive} />
          )}
          <ViewButtons />
        </div>
      ) : (
        <div className={styles.flat}>
          <Image
            src={stillPath(product, colorway)}
            alt={`${product.name} in ${colorway.label}`}
            width={640}
            height={640}
            sizes="(min-width: 900px) 40vw, 80vw"
          />
          <p>The 3D preview is off in list view. The measurements below are the same ones it uses.</p>
        </div>
      )}

      <section ref={ref} className={styles.panel} data-flat={display === 'list'} aria-labelledby="room-title">
        <RoomTabs product={product} />
        <div className={styles.title}>
          <h1 id="room-title">{product.name}</h1>
          <ColorPicker product={selection.product} value={selection.colorway.id} onChange={useStudio.getState().selectColor} />
        </div>
        {comparable ? (
          <FitReport
            product={product}
            size={size}
            other={other ?? null}
            results={results}
            why={comparison?.why ?? null}
            profile={profile}
            suggestion={suggestion}
            active={active}
            onPick={setActive}
          />
        ) : (
          <p className={styles.visualOnly}>
            This shows the look only.{' '}
            {product.asset.kind === 'shoe'
              ? 'The 3D shoe comes in one size, so it cannot show whether a size fits.'
              : 'It has no fit data.'}
          </p>
        )}
        <Switch checked={styled} onChange={useStudio.getState().setStyled}>
          Dress the whole outfit
        </Switch>
        <BodyControls profile={profile} />
      </section>
    </>
  );
}

function ViewButtons() {
  // Counted as covered, so the avatar stands above them.
  const ref = useReportInset<HTMLDivElement>('views', () => 'bottom');
  const view = useTurntable((s) => viewAt(s.angle));
  const show = useTurntable((s) => s.show);
  return (
    <div ref={ref} className={styles.views}>
      <Segments name="view" legend="Turn the avatar" options={VIEWS} value={view} onChange={show} />
    </div>
  );
}

function Unavailable({ availability, profile }: { availability: PreviewAvailability | null; profile: AvatarProfile }) {
  if (!availability || availability.available) return null;
  const names = MORPHS.filter((m) => availability.exceeded.includes(m)).join(' and ');
  const text = {
    'too-small': names
      ? `This size was not made to go around a ${names} this large, so there is no honest shape to show.`
      : `This size does not go around the ${PRESETS[profile.presetId].label.toLowerCase()} avatar.`,
    'not-authored': 'This size has no 3D shape yet. Its measurements are still compared below.',
    'outside-range': `The avatar cannot show a ${names} of that size. Your number is still used in the comparison.`,
  }[availability.reason];
  return (
    <div className={styles.unavailable} role="status">
      <strong>Preview unavailable</strong>
      <p>{text}</p>
    </div>
  );
}

interface PinsProps {
  points: FitPoint[];
  count: number;
  active: FitPoint | null;
  onPick: (point: FitPoint | null) => void;
}

/** Numbered markers that follow the 3D scene without re-rendering React. */
function Pins({ points, count, active, onPick }: PinsProps) {
  const elements = useRef(new Map<string, HTMLButtonElement>());
  useEffect(
    () =>
      onPins((spots) => {
        for (const [key, element] of elements.current) {
          const spot = spots.get(key);
          if (spot) element.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
        }
      }),
    [],
  );

  return (
    <div className={styles.pins}>
      {Array.from({ length: count }, (_, side) =>
        points.map((point, i) => {
          const key = `${side}:${point}`;
          return (
            <button
              key={key}
              ref={(el) => {
                if (el) elements.current.set(key, el);
                else elements.current.delete(key);
              }}
              type="button"
              // The numbered list in the panel is the accessible version.
              aria-hidden
              tabIndex={-1}
              data-active={active === point}
              onClick={() => onPick(active === point ? null : point)}
            >
              <span className="numeric">{i + 1}</span>
            </button>
          );
        }),
      )}
    </div>
  );
}
