import { IconButton } from '@/components/ui';
import styles from './parts.module.css';

interface PagerProps {
  page: number;
  pages: number;
  total: number;
  /** e.g. "products" */
  what: string;
  onChange: (page: number) => void;
}

export function Pager({ page, pages, total, what, onChange }: PagerProps) {
  if (total === 0) return null;
  return (
    <nav className={styles.pager} aria-label={`Pages of ${what}`}>
      <p className="numeric" role="status">
        {total} {total === 1 ? what.replace(/s$/, '') : what}
        {pages > 1 && `, page ${page} of ${pages}`}
      </p>
      {pages > 1 && (
        <>
          <IconButton icon="back" label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)} />
          <IconButton icon="next" label="Next page" disabled={page >= pages} onClick={() => onChange(page + 1)} />
        </>
      )}
    </nav>
  );
}
