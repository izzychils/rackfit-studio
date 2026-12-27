import { FIT_POINT_INFO, FIT_POINTS, type FitPoint } from '@/domain/measurements';
import { Panel } from '../parts/Panel';
import type { BandRow } from './product-fields';
import styles from './products.module.css';
import type { FormPart } from './use-product-form';

const EMPTY: BandRow = { min: '', max: '', critical: false };

/** How the piece is meant to sit. A bomber should have more room at the chest than a tee. */
export function FitGuide({ fields: { bands, points }, set, errorFor }: FormPart) {
  const change = (point: FitPoint, next: Partial<BandRow>) =>
    set({ bands: { ...bands, [point]: { ...EMPTY, ...bands[point], ...next } } });
  const shown = FIT_POINTS.filter((p) => points.includes(p) || bands[p]);
  const problem = errorFor('easeBands');
  return (
    <Panel
      title="How it should sit"
      lead="How many centimetres wider than the body it is meant to be, from and to. For a piece that hugs, start below 0. Fit advice compares every size with this."
    >
      <div className={styles.scroll}>
        <table className={styles.chart}>
          <thead>
            <tr>
              <th scope="col">Point</th>
              <th scope="col">From</th>
              <th scope="col">To</th>
              <th scope="col">Important</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const { label } = FIT_POINT_INFO[p];
              const band = bands[p] ?? EMPTY;
              const wrong = errorFor(`easeBands.${p}`) !== undefined;
              return (
                <tr key={p}>
                  <th scope="row">{label}</th>
                  {(['min', 'max'] as const).map((end) => (
                    <td key={end}>
                      <input
                        className={styles.small}
                        inputMode="text"
                        aria-label={`${label}, ${end === 'min' ? 'from' : 'to'}`}
                        aria-invalid={wrong}
                        value={band[end]}
                        onChange={(e) => change(p, { [end]: e.currentTarget.value })}
                      />
                    </td>
                  ))}
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`${label} is important`}
                      checked={band.critical}
                      onChange={(e) => change(p, { critical: e.currentTarget.checked })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {problem && (
        <p className={styles.error} role="alert">
          {problem}
        </p>
      )}
    </Panel>
  );
}
