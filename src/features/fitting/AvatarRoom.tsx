import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Price } from '@/components/product/Price';
import { Badge, Button, Segments } from '@/components/ui';
import { assets } from '@/content/manifest';
import { bodyMeasurements, isMeasured } from '@/domain/avatar/profile';
import { previewOf } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { isSmall } from '@/domain/catalog/kinds';
import { compareSizes, evaluateFit, suggestSize } from '@/domain/fit/engine';
import type { FitPoint } from '@/domain/measurements';
import { OutfitBar } from '@/features/cart/OutfitBar';
import { useStockLeft } from '@/features/cart/stock';
import { StockNote } from '@/features/cart/StockNote';
import { ColorPicker } from '@/features/product/ColorPicker';
import { FootLength } from '@/features/product/FootLength';
import { SizePicker } from '@/features/product/SizePicker';
import { useOutfit } from '@/features/studio/companions';
import { useReportInset } from '@/features/studio/insets';
import { panelEdge } from '@/features/studio/panel-edge';
import { stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable, viewAt, type View } from '@/features/studio/turntable';
import { OutfitList } from '@/features/wardrobe/OutfitList';
import { PieceSwitcher, useDocked } from '@/features/wardrobe/PieceSwitcher';
import styles from './AvatarRoom.module.css';
import { BodyCard } from './body/BodyCard';
import { LiveMeasures } from './body/LiveMeasures';
import { useDressed } from './dressed';
import { SizeChips } from './fit/SizeChips';
import { Verdict } from './fit/Verdict';
import { onPins } from './pins';
import { RoomTabs } from './RoomTabs';
import { StretchNote } from './StretchNote';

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
  const unit = useStudio((s) => s.unit);
  const follow = useStudio((s) => s.follow);
  const compareSizeId = useStudio((s) => s.compareSizeId);
  const dressed = useDressed((s) => s.dressed);
  const changing = useDressed((s) => s.waiting > 0);
  const docked = useDocked();
  const outfit = useOutfit();
  const left = useStockLeft();
  const [active, setActive] = useState<FitPoint | null>(null);

  const comparable = product.modes.includes('fit');
  const other = comparable ? product.sizes.find((s) => s.id === compareSizeId) : undefined;
  const body = useMemo(() => bodyMeasurements(profile), [profile]);
  const all = useMemo(
    () => new Map(comparable ? product.sizes.map((s) => [s.id, evaluateFit(product, s, body)]) : []),
    [comparable, product, body],
  );
  const comparison = useMemo(() => (other ? compareSizes(product, size, other, body) : null), [product, size, other, body]);
  const result = all.get(size.id);
  const results = comparison ? [comparison.a, comparison.b] : result ? [result] : [];
  const suggestion = comparable ? suggestSize(product, body, (p) => isMeasured(profile, p)) : null;
  const suggested = suggestion?.size.id ?? null;
  const shown = other ? [size, other] : [size];

  // Only when asked to. Otherwise the same garment stays on, and gets tighter or looser with the body.
  useEffect(() => {
    if (follow && suggested && suggested !== size.id) useStudio.getState().selectSize(suggested);
  }, [follow, suggested, size.id]);

  return (
    <>
      {docked && <PieceSwitcher selection={selection} />}
      {display === '3d' ? (
        <div className={styles.stage} data-dressed={dressed}>
          <div className={styles.slots} data-count={shown.length}>
            {shown.map((s, i) => (
              <div key={i} className={styles.slot}>
                {comparable && (
                  <>
                    <p className={styles.sizeLabel} data-side={i === 0 ? 'a' : 'b'}>
                      {s.label}
                    </p>
                    <StretchNote
                      preview={previewOf(assets, product, s.id, profile)}
                      overall={all.get(s.id)?.overall ?? 'unknown'}
                    />
                  </>
                )}
              </div>
            ))}
          </div>
          <LiveMeasures profile={profile} crowded={shown.length > 1} />
          {(!dressed || changing) && (
            <p className={styles.dressing} role="status">
              {dressed ? 'Changing…' : 'Getting dressed…'}
            </p>
          )}
          {results.length > 0 && (
            <Pins points={results[0]!.points.map((p) => p.point)} count={shown.length} active={active} onPick={setActive} />
          )}
          <ViewButtons small={isSmall(product.asset.kind)} />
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
        {!docked && <PieceSwitcher selection={selection} />}
        <RoomTabs />
        <div className={styles.title}>
          <div>
            <h1 id="room-title">{product.name}</h1>
            <p>
              <Price price={product.price} brief /> <StockNote left={left(selection)} />
            </p>
          </div>
          <ColorPicker product={product} value={colorway.id} onChange={useStudio.getState().selectColor} />
        </div>
        {comparable && result ? (
          <>
            <SizeChips
              product={product}
              value={size.id}
              results={all}
              suggested={suggested}
              soldOut={(sizeId) => left({ ...selection, size: { ...size, id: sizeId } }) === 0}
              onChange={useStudio.getState().selectSize}
            />
            <Verdict product={product} result={result} comparison={comparison} suggestion={suggestion} unit={unit} />
          </>
        ) : (
          <>
            <SizePicker product={product} value={size.id} onChange={useStudio.getState().selectSize} />
            {product.asset.kind === 'shoe' ? (
              <FootLength product={product} />
            ) : (
              <p className={styles.visualOnly}>This shows the look only. It comes in one size, so there is nothing to compare.</p>
            )}
          </>
        )}
        <BodyCard profile={profile} results={results} active={active} onPick={setActive} />
        <OutfitList />
        <p className={styles.approximate}>
          <Badge>Approximate preview</Badge> It shows shape and proportion. Real cloth may fall differently, and layers are drawn
          over each other, not simulated.
        </p>
        <OutfitBar pieces={outfit} />
      </section>
    </>
  );
}

function ViewButtons({ small }: { small: boolean }) {
  // Counted as covered, so the avatar stands above them.
  const ref = useReportInset<HTMLDivElement>('views', () => 'bottom');
  const view = useTurntable((s) => viewAt(s.angle));
  const { show, setClose } = useTurntable.getState();
  const close = useTurntable((s) => s.close);
  return (
    <div ref={ref} className={styles.views}>
      {small && (
        <Button tone="secondary" size="small" icon={close ? 'figure' : 'search'} onClick={() => setClose(!close)}>
          {close ? 'Whole outfit' : 'Close up'}
        </Button>
      )}
      <Segments name="view" legend="Turn the avatar" options={VIEWS} value={view} onChange={show} />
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
