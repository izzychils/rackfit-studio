import { GRID } from '@/domain/design/placement';
import { PRINT_CM } from '../artboard';
import styles from './Guides.module.css';
import { useGuides } from './settings';

const LINES = Array.from({ length: Math.round(1 / GRID) - 1 }, (_, i) => (i + 1) * GRID).filter((n) => Math.abs(n - 0.5) > 0.001);
const share = (n: number) => `${n * 100}%`;

/**
 * Lines over the drawing board: a tenth of the area apart, one through each
 * middle, and the edge of what can be printed. They are ordinary page elements
 * on top of the canvas, so they cannot end up in the artwork.
 */
export function Guides() {
  const { grid, rulers, held } = useGuides();
  return (
    <div className={styles.guides} aria-hidden data-testid="guides" data-grid={grid}>
      <svg width="100%" height="100%">
        {grid && LINES.map((n) => <line key={`x${n}`} x1={share(n)} x2={share(n)} y1="0" y2="100%" />)}
        {grid && LINES.map((n) => <line key={`y${n}`} y1={share(n)} y2={share(n)} x1="0" x2="100%" />)}
        {grid && <line data-middle x1="50%" x2="50%" y1="0" y2="100%" />}
        {grid && <line data-middle y1="50%" y2="50%" x1="0" x2="100%" />}
        {held.x !== null && <line data-held x1={share(held.x)} x2={share(held.x)} y1="0" y2="100%" />}
        {held.y !== null && <line data-held y1={share(held.y)} y2={share(held.y)} x1="0" x2="100%" />}
      </svg>
      {rulers && <Ruler cm={PRINT_CM.widthCm} across />}
      {rulers && <Ruler cm={PRINT_CM.heightCm} />}
    </div>
  );
}

function Ruler({ cm, across = false }: { cm: number; across?: boolean }) {
  return (
    <div className={styles.ruler} data-across={across}>
      {Array.from({ length: Math.floor(cm) + 1 }, (_, i) => (
        <i key={i} data-long={i % 5 === 0} style={{ [across ? 'left' : 'top']: share(i / cm) }}>
          {i % 5 === 0 && i}
        </i>
      ))}
    </div>
  );
}
