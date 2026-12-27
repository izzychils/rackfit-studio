'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, ButtonLink, EmptyState, Segments, Skeleton } from '@/components/ui';
import type { CommunityDesign } from '@/domain/design/contract';
import { messageOf } from '@/lib/api';
import { lookbookApi, type LookbookSort } from './api';
import styles from './Community.module.css';
import { DesignCard } from './DesignCard';

const SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'popular', label: 'Most liked' },
] as const;

/** Tees other people drew, a page at a time. */
export function CommunityWall() {
  const [sort, setSort] = useState<LookbookSort>('newest');
  return (
    <section className={styles.wall} aria-labelledby="community-title">
      <div className={styles.head}>
        <div>
          <h2 id="community-title" className="display">
            Drawn by people here
          </h2>
          <p>Tees made on the design page. Open one to turn it around and try it on.</p>
        </div>
        <div className={styles.tools}>
          <Segments name="community-sort" legend="Order" options={SORTS} value={sort} onChange={setSort} />
          <ButtonLink href="/design" tone="secondary" icon="spark">
            Draw your own
          </ButtonLink>
        </div>
      </div>
      <Designs key={sort} sort={sort} />
    </section>
  );
}

function Designs({ sort }: { sort: LookbookSort }) {
  const [designs, setDesigns] = useState<CommunityDesign[] | null>(null);
  const [page, setPage] = useState({ next: 1, pages: 1 });
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(
    async (number: number) => {
      setBusy(true);
      setFailure(null);
      try {
        const { items, pages } = await lookbookApi.page(sort, number);
        // Somebody may have published in between, which pushes a design onto the next page as well.
        setDesigns((now) => {
          const seen = new Set(now?.map((d) => d.id));
          return [...(now ?? []), ...items.filter((d) => !seen.has(d.id))];
        });
        setPage({ next: number + 1, pages });
      } catch (error) {
        setFailure(messageOf(error));
      }
      setBusy(false);
    },
    [sort],
  );
  useEffect(() => {
    // The first page belongs to opening the wall, and a reply that comes twice is only shown once.
    void Promise.resolve().then(() => load(1));
  }, [load]);

  if (!designs)
    return failure ? (
      <EmptyState icon="image" title="Nothing to show here yet" action={<Button onClick={() => void load(1)}>Try again</Button>}>
        {failure}
      </EmptyState>
    ) : (
      <Skeleton height={320} />
    );
  if (designs.length === 0)
    return (
      <EmptyState icon="spark" title="Be the first" action={<ButtonLink href="/design">Design a tee</ButtonLink>}>
        Nobody has published a design yet.
      </EmptyState>
    );
  return (
    <>
      <div className={styles.grid}>
        {designs.map((d) => (
          <DesignCard key={d.id} design={d} href={`/lookbook/community/${d.id}`}>
            <p>
              by {d.designer}
              {d.likes > 0 && `, ${d.likes} ${d.likes === 1 ? 'like' : 'likes'}`}
            </p>
          </DesignCard>
        ))}
      </div>
      {failure && <p role="alert">{failure}</p>}
      {page.next <= page.pages && (
        <Button tone="secondary" disabled={busy} className={styles.more!} onClick={() => void load(page.next)}>
          {busy ? 'Loading…' : 'Show more'}
        </Button>
      )}
    </>
  );
}
