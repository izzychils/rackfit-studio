import Link from 'next/link';
import type { ReactNode } from 'react';
import styles from './Tile.module.css';

interface TileProps {
  label: string;
  value: ReactNode;
  note: ReactNode;
  /** Where pressing the number goes. */
  href?: string;
  /** How full a limit is, from 0 to 1. */
  meter?: { share: number; goal?: number; tone: 'good' | 'warn' | 'plain' };
}

/** One number, what it counts, and what to make of it. */
export function Tile({ label, value, note, href, meter }: TileProps) {
  return (
    <div className={styles.tile}>
      <dt>{label}</dt>
      <dd>
        <strong>{href ? <Link href={href}>{value}</Link> : value}</strong>
        {meter && (
          <span className={styles.meter} data-tone={meter.tone} aria-hidden>
            <i style={{ width: `${Math.min(1, meter.share) * 100}%` }} />
            {meter.goal !== undefined && <b style={{ left: `${meter.goal * 100}%` }} />}
          </span>
        )}
        <span>{note}</span>
      </dd>
    </div>
  );
}

export const Tiles = ({ children }: { children: ReactNode }) => <dl className={styles.tiles}>{children}</dl>;
