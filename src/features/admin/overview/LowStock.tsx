import Link from 'next/link';
import { useState } from 'react';
import { Badge, Button } from '@/components/ui';
import { wardrobe } from '@/content';
import type { LowRow } from '../api';
import panel from '../parts/Panel.module.css';
import styles from '../parts/Table.module.css';

const FIRST = 8;

/** A new product has none of anything, so this list can be long. It opens a little at a time. */
export function LowStock({ rows }: { rows: readonly LowRow[] }) {
  const [all, setAll] = useState(false);
  if (rows.length === 0) return <p className={panel.quiet}>Nothing is running out.</p>;
  return (
    <>
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Piece</th>
              <th scope="col" data-number>
                Left
              </th>
            </tr>
          </thead>
          <tbody>
            {(all ? rows : rows.slice(0, FIRST)).map((r) => {
              const ours = wardrobe.find(r.productId);
              return (
                <tr key={`${r.productId}.${r.colorId}.${r.sizeId}`}>
                  <th scope="row">
                    <Link href={`/admin/products/${encodeURIComponent(r.productId)}#stock`}>
                      {r.name ?? ours?.name ?? r.productId}
                    </Link>
                    <small>
                      {r.color ?? ours?.colorways.find((c) => c.id === r.colorId)?.label ?? r.colorId},{' '}
                      {r.size ?? ours?.sizes.find((s) => s.id === r.sizeId)?.label ?? r.sizeId}
                    </small>
                  </th>
                  <td data-label="Left" data-number>
                    {r.left === 0 ? <Badge tone="alert">Sold out</Badge> : (r.left ?? 'Few')}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > FIRST && (
        <div>
          <Button tone="secondary" size="small" onClick={() => setAll(!all)}>
            {all ? 'Show fewer' : `Show all ${rows.length}`}
          </Button>
        </div>
      )}
    </>
  );
}
