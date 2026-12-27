import { Skeleton } from '@/components/ui';
import { LOW_STOCK } from '@/domain/catalog/stock';
import { designs, orders, stock } from '../api';
import { Failed } from '../parts/Notice';
import { Panel } from '../parts/Panel';
import { Tile, Tiles } from '../parts/Tile';
import { useResource } from '../use-resource';
import { LowStock } from './LowStock';

/** The work that is waiting, as numbers that lead to it. */
export function ShopToday() {
  const book = useResource('orders', () => orders.list({ page: 1 }));
  const flagged = useResource('attention', () => orders.list({ page: 1, needs_attention: true }));
  const reported = useResource('reported', () => designs.list({ page: 1, reported: true }));
  const low = useResource('low', () => stock.low(LOW_STOCK));
  const counts = book.data?.counts ?? {};
  const wait = '–';
  return (
    <>
      {book.error && <Failed error={book.error} onRetry={book.reload} />}
      <Tiles>
        <Tile
          label="To pack"
          value={book.data ? (counts['paid'] ?? 0) : wait}
          note="Paid, and waiting for you"
          href="/admin/orders?view=paid"
        />
        <Tile
          label="Orders to look at"
          value={flagged.data?.total ?? wait}
          note="Late or double payments, and refunds"
          href="/admin/orders?view=attention"
        />
        <Tile
          label="On their way"
          value={book.data ? (counts['shipped'] ?? 0) : wait}
          note="Mark them once they arrive"
          href="/admin/orders?view=shipped"
        />
        <Tile
          label="Reported designs"
          value={reported.data?.total ?? wait}
          note="Somebody says they should not be there"
          href="/admin/designs"
        />
      </Tiles>
      <Panel title="Running out" lead={`Colours and sizes with ${LOW_STOCK} or fewer left.`}>
        {low.error ? (
          <Failed error={low.error} onRetry={low.reload} />
        ) : low.data ? (
          <LowStock rows={low.data} />
        ) : (
          <Skeleton height={160} />
        )}
      </Panel>
    </>
  );
}
