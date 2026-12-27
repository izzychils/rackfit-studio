'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Badge, Button, Chip, Dialog, EmptyState, Skeleton, TextArea } from '@/components/ui';
import { REPORT_REASONS } from '@/domain/design/contract';
import { STATUS_WORD } from '@/features/designs/words';
import { designs, type DesignQuery, type DesignToReview } from '../api';
import { Failed } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { Pager } from '../parts/Pager';
import panel from '../parts/Panel.module.css';
import { useAction, useResource } from '../use-resource';
import styles from './DesignReview.module.css';

type View = 'reported' | NonNullable<DesignQuery['status']>;
const VIEWS: readonly { value: View; label: string; empty: string }[] = [
  { value: 'reported', label: 'Reported', empty: 'Nobody has reported a design.' },
  { value: 'pending', label: 'Waiting for you', empty: 'Nothing is waiting. New designs only wait here if Settings says so.' },
  { value: 'published', label: 'In the lookbook', empty: 'Nobody has published a design yet.' },
  { value: 'hidden', label: 'Taken down', empty: 'Nothing has been taken down.' },
];
const reasonOf = (id: string) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id;

/** What people drew and showed to everybody. Drafts are private, and the API never lists them. */
export function DesignReview() {
  const [view, setView] = useState<View>('reported');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useResource(`${view}#${page}`, () =>
    designs.list({ page, ...(view === 'reported' ? { reported: true } : { status: view }) }),
  );
  const show = (next: View) => {
    setView(next);
    setPage(1);
  };
  return (
    <>
      <PageHead
        title="Designs"
        lead="Tees people drew for the lookbook. Take one down, and its designer sees why and cannot publish it again."
      />
      <div className={panel.chips} role="group" aria-label="Which designs">
        {VIEWS.map((v) => (
          <Chip key={v.value} selected={view === v.value} onClick={() => show(v.value)}>
            {v.label}
          </Chip>
        ))}
      </div>
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={320} />}
      {data && data.items.length > 0 && (
        <>
          <ul className={styles.designs} data-loading={loading}>
            {data.items.map((d) => (
              <Design key={d.id} design={d} onChange={reload} />
            ))}
          </ul>
          <Pager page={page} pages={data.pages} total={data.total} what="designs" onChange={setPage} />
        </>
      )}
      {data && data.items.length === 0 && (
        <EmptyState icon="spark" title="Nothing here">
          {VIEWS.find((v) => v.value === view)!.empty}
        </EmptyState>
      )}
    </>
  );
}

function Design({ design: d, onChange }: { design: DesignToReview; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const [hiding, setHiding] = useState(false);
  const [reason, setReason] = useState('');
  const review = (body: Parameters<typeof designs.review>[1]) =>
    void run(() => designs.review(d.id, body)).then((done) => {
      setHiding(false);
      if (done) onChange();
    });
  const pictures = [d.preview, d.front, d.back].filter((url) => url !== null);
  return (
    <li aria-busy={busy}>
      <div className={styles.pictures}>
        {pictures.map((url, i) => (
          <Image key={url} src={url} alt={i === 0 ? `${d.title}, by ${d.designer}` : ''} width={320} height={320} />
        ))}
      </div>
      <div className={styles.words}>
        <h2>{d.title}</h2>
        <p>
          by {d.designer} <Badge tone={d.status === 'published' ? 'good' : 'plain'}>{STATUS_WORD[d.status]}</Badge>
        </p>
        {d.description && <p>{d.description}</p>}
        {d.hiddenReason && <p>Taken down: {d.hiddenReason}</p>}
        {d.reports.length > 0 && (
          <ul className={styles.reports} aria-label="Reports">
            {d.reports.map((report, i) => (
              <li key={i}>
                <strong>{reasonOf(report.reason)}</strong>
                {report.note && `: ${report.note}`}
              </li>
            ))}
          </ul>
        )}
        {error && <Failed error={error} />}
        <div className={panel.row}>
          {(d.status !== 'published' || d.openReports > 0) && (
            <Button size="small" disabled={busy} onClick={() => review({ action: 'publish' })}>
              {d.status === 'published' ? 'It is fine' : 'Put it in the lookbook'}
            </Button>
          )}
          {d.status !== 'hidden' && (
            <Button tone="secondary" size="small" disabled={busy} onClick={() => setHiding(true)}>
              Take it down
            </Button>
          )}
        </div>
      </div>
      {hiding && (
        <Dialog
          title={`Take down “${d.title}”?`}
          onClose={() => setHiding(false)}
          actions={
            <>
              <Button disabled={busy || !reason.trim()} onClick={() => review({ action: 'hide', reason: reason.trim() })}>
                {busy ? 'Working…' : 'Take it down'}
              </Button>
              <Button tone="secondary" onClick={() => setHiding(false)}>
                Leave it
              </Button>
            </>
          }
        >
          <TextArea
            label="Why? The designer reads this"
            placeholder="It uses a brand’s logo."
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
          />
        </Dialog>
      )}
    </li>
  );
}
