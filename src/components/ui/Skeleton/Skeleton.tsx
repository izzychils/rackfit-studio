import styles from './Skeleton.module.css';

/** Holds a place while something loads, so the page does not jump. */
export function Skeleton({ width = '100%', height = 20 }: { width?: number | string; height?: number | string }) {
  return <span className={styles.bone} style={{ width, height }} aria-hidden />;
}
