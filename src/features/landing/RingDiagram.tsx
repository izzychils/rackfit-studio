import styles from './RingDiagram.module.css';

/** Chests are wider than they are deep. These keep the perimeter right enough to compare. */
const WIDE = 1.17;
const DEEP = 0.8;
/** Centimetres across the drawing. */
const VIEW = 54;

/** A body and a garment seen from above, to the same scale. */
export function RingDiagram({ bodyCm, garmentCm }: { bodyCm: number; garmentCm: number }) {
  const radius = (around: number) => around / (2 * Math.PI);
  const [body, cloth] = [radius(bodyCm), radius(garmentCm)];
  return (
    <svg viewBox={`${-VIEW / 2} ${-VIEW / 2.7} ${VIEW} ${VIEW / 1.35}`} className={styles.diagram} aria-hidden focusable={false}>
      <ellipse className={styles.body} rx={body * WIDE} ry={body * DEEP} />
      <ellipse className={styles.cloth} rx={cloth * WIDE} ry={cloth * DEEP} />
    </svg>
  );
}
