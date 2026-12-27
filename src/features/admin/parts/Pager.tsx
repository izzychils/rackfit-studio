import { IconButton } from '@/components/ui';
import styles from './parts.module.css';

export function Pager({
  at,
  what,
  onChange,
}: {
  at: { page: number; page_size: number; total: number; total_pages: number };
  /** e.g. "products" */ what: string;
  onChange: (page: number) => void;
}) {
  if (at.total === 0) return null;
  const first = (at.page - 1) * at.page_size + 1;
  return (
    <nav className={styles.pager} aria-label={`Pages of ${what}`}>
      <p className="numeric" role="status">
        {first} to {Math.min(at.total, first + at.page_size - 1)} of {at.total} {what}
      </p>
      {at.total_pages > 1 && (
        <>
          <IconButton icon="back" label="Previous page" disabled={at.page <= 1} onClick={() => onChange(at.page - 1)} />
          <IconButton icon="next" label="Next page" disabled={at.page >= at.total_pages} onClick={() => onChange(at.page + 1)} />
        </>
      )}
    </nav>
  );
}
