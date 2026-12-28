import { useEffect, useMemo, useState } from 'react';
import { Price } from '@/components/product/Price';
import { Badge } from '@/components/ui';
import { assets } from '@/content/manifest';
import { bodyMeasurements, isMeasured } from '@/domain/avatar/profile';
import { previewOf } from '@/domain/catalog/assets';
import type { Selection } from '@/domain/catalog/catalog';
import { isSmall } from '@/domain/catalog/kinds';
import { compareSizes, evaluateFit, suggestSize } from '@/domain/fit/engine';
import { onTheLine } from '@/domain/fit/trust';
import type { FitPoint } from '@/domain/measurements';
import { OutfitBar } from '@/features/cart/OutfitBar';
import { stockOf } from '@/features/cart/stock';
import { StockNote } from '@/features/cart/StockNote';
import { ColorPicker } from '@/features/product/ColorPicker';
import { FootLength } from '@/features/product/FootLength';
import { SizePicker } from '@/features/product/SizePicker';
import { useOutfit } from '@/features/studio/companions';
import { useReportInset } from '@/features/studio/insets';
import { panelEdge } from '@/features/studio/panel-edge';
import { useStudio } from '@/features/studio/store';
import { OutfitList } from '@/features/wardrobe/OutfitList';
import { PieceSwitcher, useDocked } from '@/features/wardrobe/PieceSwitcher';
import styles from './AvatarRoom.module.css';
import { BodyCard } from './body/BodyCard';
import { LiveMeasures } from './body/LiveMeasures';
import { useDressed } from './dressed';
import { SizeChips } from './fit/SizeChips';
import { Verdict } from './fit/Verdict';
import { DrawnRoom } from './DrawnRoom';
import { PinMarkers } from './PinMarkers';
import { RoomTabs } from './RoomTabs';
import { StretchNote } from './StretchNote';
import { ViewButtons } from './ViewButtons';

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
  const sizeIds = useMemo(() => (other ? [size.id, other.id] : [size.id]), [size.id, other]);

  // Only when asked to. Otherwise the same garment stays on, and gets tighter or looser with the body.
  useEffect(() => {
    if (follow && suggested && suggested !== size.id) useStudio.getState().selectSize(suggested);
  }, [follow, suggested, size.id]);

  return (
    <>
      {docked && <PieceSwitcher selection={selection} />}
      <div className={styles.stage} data-dressed={dressed}>
        {display === 'list' && <DrawnRoom selection={selection} profile={profile} sizeIds={sizeIds} />}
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
          <PinMarkers points={results[0]!.points.map((p) => p.point)} count={shown.length} active={active} onPick={setActive} />
        )}
        <ViewButtons small={isSmall(product.asset.kind)} />
      </div>

      <section ref={ref} className={styles.panel} aria-labelledby="room-title">
        {!docked && <PieceSwitcher selection={selection} />}
        <RoomTabs />
        <div className={styles.title}>
          <div>
            <h1 id="room-title">{product.name}</h1>
            <p>
              <Price price={product.price} brief /> <StockNote left={stockOf(selection)} />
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
              soldOut={(sizeId) => stockOf({ ...selection, size: { ...size, id: sizeId } }) === 0}
              onChange={useStudio.getState().selectSize}
            />
            <Verdict
              product={product}
              result={result}
              comparison={comparison}
              suggestion={suggestion}
              close={onTheLine(product, size, body)}
              unit={unit}
            />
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
          {display === 'list' && ' Drawn without 3D here, with the same body, the same clothes and the same sizes.'}
        </p>
        <OutfitBar pieces={outfit} />
      </section>
    </>
  );
}
