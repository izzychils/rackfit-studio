'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, ButtonLink, Dialog, EmptyState, Skeleton } from '@/components/ui';
import type { MyDesign } from '@/domain/design/contract';
import { SignInFirst } from '@/features/auth/SignInFirst';
import { useAccount } from '@/features/auth/store';
import { messageOf } from '@/lib/api';
import { designApi } from './api';
import styles from './Community.module.css';
import { DesignCard } from './DesignCard';
import { STATUS_WORD } from './words';

/** Every tee this account has drawn, with what can be done to each. */
export function MyDesigns() {
  const account = useAccount();
  const [designs, setDesigns] = useState<MyDesign[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<MyDesign | null>(null);
  const load = useCallback(() => designApi.list().then(setDesigns, (error: unknown) => setFailure(messageOf(error))), []);
  const retry = () => {
    setFailure(null);
    void load();
  };
  const member = account?.id;
  useEffect(() => {
    if (member) void load();
  }, [member, load]);

  if (account === null)
    return (
      <SignInFirst icon="spark" title="Sign in to see your designs">
        Designs you save are kept in your account. Drawing one needs no account.
      </SignInFirst>
    );
  if (!designs)
    return failure ? (
      <EmptyState icon="alert" title="Your designs did not load" action={<Button onClick={retry}>Try again</Button>}>
        {failure}
      </EmptyState>
    ) : (
      <Skeleton height={320} />
    );
  if (designs.length === 0)
    return (
      <EmptyState icon="spark" title="Nothing drawn yet" action={<ButtonLink href="/design">Design a tee</ButtonLink>}>
        Draw something and save it, and it is here on every device.
      </EmptyState>
    );

  const act = async (design: MyDesign, work: () => Promise<Partial<MyDesign> | null>) => {
    setBusy(design.id);
    setFailure(null);
    try {
      const change = await work();
      setDesigns((all) => all!.flatMap((d) => (d.id !== design.id ? [d] : change ? [{ ...d, ...change }] : [])));
    } catch (error) {
      setFailure(messageOf(error));
    }
    setBusy(null);
  };
  const remove = (design: MyDesign) => {
    setLeaving(null);
    return act(design, async () => {
      await designApi.remove(design.id);
      return null;
    });
  };

  return (
    <div className={styles.wall}>
      <div className={styles.head}>
        <p role="status">{designs.length === 1 ? '1 design' : `${designs.length} designs`}</p>
        <ButtonLink href="/design" icon="plus">
          New design
        </ButtonLink>
      </div>
      {failure && <p role="alert">{failure}</p>}
      <div className={styles.grid}>
        {designs.map((d) => (
          <div key={d.id} className={styles.mine} aria-busy={busy === d.id}>
            <DesignCard design={d} href={`/design?id=${d.id}`} heading="h2">
              <Badge tone={d.status === 'published' ? 'good' : d.status === 'hidden' ? 'alert' : 'plain'}>
                {STATUS_WORD[d.status]}
              </Badge>
            </DesignCard>
            {d.status === 'hidden' && d.hiddenReason && <p className={styles.note}>{d.hiddenReason}</p>}
            <div className={styles.actions}>
              {d.status === 'published' && <Link href={`/lookbook/community/${d.id}`}>See it</Link>}
              {(d.status === 'published' || d.status === 'pending') && (
                <Button
                  tone="secondary"
                  size="small"
                  disabled={busy !== null}
                  onClick={() => void act(d, async () => ({ status: await designApi.unpublish(d.id) }))}
                >
                  Take it out
                </Button>
              )}
              <Button tone="ghost" size="small" icon="trash" disabled={busy !== null} onClick={() => setLeaving(d)}>
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>
      {leaving && (
        <Dialog
          title={`Delete “${leaving.title}”?`}
          onClose={() => setLeaving(null)}
          actions={
            <>
              <Button onClick={() => void remove(leaving)}>Yes, delete it</Button>
              <Button tone="secondary" onClick={() => setLeaving(null)}>
                Keep it
              </Button>
            </>
          }
        >
          <p>It goes for good, and out of the lookbook as well if it is there.</p>
        </Dialog>
      )}
    </div>
  );
}
