import { Button, Switch } from '@/components/ui';
import type { Product } from '@/domain/catalog/schema';
import type { FitComparison, FitResult, Suggestion } from '@/domain/fit/engine';
import { SOURCE, STRETCH_UNKNOWN } from '@/domain/fit/trust';
import { explainPoint } from '@/domain/fit/words';
import { FIT_POINT_INFO, type FitPoint, type Unit } from '@/domain/measurements';
import { useStudio } from '@/features/studio/store';
import styles from './Verdict.module.css';

interface VerdictProps {
  product: Product;
  result: FitResult;
  comparison: FitComparison | null;
  suggestion: Suggestion | null;
  /** A centimetre more or less would change the answer. */
  close: boolean;
  unit: Unit;
}

const list = (items: string[]) =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const names = (points: readonly FitPoint[]) => list(points.map((p) => FIT_POINT_INFO[p].label.toLowerCase()));

/** Says whose body the answer is about, every time it gives one. */
function certainty({ basis, missing }: Suggestion): string {
  switch (basis) {
    case 'yours':
      return 'Based on the numbers you typed in. It is still an estimate: cloth and taste vary.';
    case 'partly':
      return `An estimate. We used your numbers where you typed them in, and the mannequin’s ${names(missing)}.`;
    case 'mannequin':
      return `An estimate for this mannequin, not for you. Type in your own ${names(missing)} below for a better one.`;
  }
}

/** The answer first, then why, then how sure it is. */
export function Verdict({ product, result, comparison, suggestion, close, unit }: VerdictProps) {
  const { selectSize, selectCompareSize, setFollow } = useStudio.getState();
  const compareSizeId = useStudio((s) => s.compareSizeId);
  const follow = useStudio((s) => s.follow);
  const other = comparison?.b;
  const source = SOURCE[result.provenance];
  const isSuggested = suggestion?.size.id === result.sizeId;
  const why = result.points
    .filter((p) => p.critical)
    .map((p) => explainPoint(p, unit))
    .slice(0, 2);
  return (
    <div className={styles.verdict}>
      <div role="status" className={styles.answers} data-pair={other !== undefined}>
        {[result, ...(other ? [other] : [])].map((r, i) => (
          <p key={i} data-verdict={r.overall}>
            <b>{r.sizeLabel}.</b> {r.headline}
          </p>
        ))}
      </div>
      {other ? <p>{comparison.why(unit)}</p> : why.map((line) => <p key={line}>{line}</p>)}
      {!other && close && <p>It is close: one centimetre more or less would change this answer.</p>}

      {suggestion && (
        <div className={styles.suggestion}>
          <p>
            {isSuggested ? (
              <>
                <b>{suggestion.size.label} is the size we suggest</b> for this body.
              </>
            ) : (
              <>
                We suggest <b>{suggestion.size.label}</b> for this body. {suggestion.result.headline}.
              </>
            )}
          </p>
          <p className={styles.sure}>{certainty(suggestion)}</p>
          {!isSuggested && !follow && (
            <Button size="small" tone="accent" onClick={() => selectSize(suggestion.size.id)}>
              Wear {suggestion.size.label} instead
            </Button>
          )}
          <Switch checked={follow} onChange={setFollow}>
            Change the size when the body changes
          </Switch>
        </div>
      )}

      <p className={styles.source}>
        <b>{source.title}</b> {source.text}
        {product.stretch === null && ` ${STRETCH_UNKNOWN}`}
      </p>

      {product.sizes.length > 1 && (
        <label className={styles.compare}>
          Compare side by side with
          <select value={compareSizeId ?? ''} onChange={(e) => selectCompareSize(e.currentTarget.value || null)}>
            <option value="">No other size</option>
            {product.sizes
              .filter((s) => s.id !== result.sizeId)
              .map((s) => (
                <option key={s.id} value={s.id} disabled={!s.available}>
                  {s.label}
                </option>
              ))}
          </select>
        </label>
      )}
    </div>
  );
}
