'use client';

import { useCallback, useEffect, useState } from 'react';
import { Breadcrumbs, Button, ButtonLink, EmptyState, Skeleton, Switch } from '@/components/ui';
import { wardrobe } from '@/content';
import type { CommunityDesign } from '@/domain/design/contract';
import { useAccount } from '@/features/auth/store';
import { TEE } from '@/features/designer/artboard';
import { PhotoFlow } from '@/features/photo/PhotoFlow';
import { ApiFailure, messageOf } from '@/lib/api';
import { lookbookApi } from './api';
import styles from './Community.module.css';
import { LikeButton } from './LikeButton';
import { ReportDesign } from './ReportDesign';
import { TeeStage } from './TeeStage';

/** One published design: around it, on the mannequin, and on the shopper's own photo. */
export function CommunityTee({ id }: { id: string }) {
  const account = useAccount();
  const [design, setDesign] = useState<CommunityDesign | null>(null);
  const [failure, setFailure] = useState<{ text: string; gone: boolean } | null>(null);
  const load = useCallback(
    () =>
      lookbookApi.read(id).then(
        (d) => {
          setDesign(d);
          setFailure(null);
        },
        (error: unknown) =>
          setFailure({
            text: messageOf(error),
            gone: error instanceof ApiFailure && error.status === 404 && error.code !== 'NOT_OPEN',
          }),
      ),
    [id],
  );
  const known = account !== undefined;
  const member = account?.id;
  // Who is asking decides whether the heart is filled.
  useEffect(() => {
    if (known) void load();
  }, [known, member, load]);

  if (design) return <Tee key={`${design.id}.${design.liked}`} design={design} />;
  if (!failure) return <Skeleton height={480} />;
  return (
    <EmptyState
      whole
      icon="image"
      title={failure.gone ? 'This design is not here' : 'The design did not load'}
      action={
        failure.gone ? (
          <ButtonLink href="/lookbook">Back to the lookbook</ButtonLink>
        ) : (
          <Button onClick={() => void load()}>Try again</Button>
        )
      }
    >
      {failure.gone ? 'It may have been taken out of the lookbook.' : failure.text}
    </EmptyState>
  );
}

function Tee({ design }: { design: CommunityDesign }) {
  const [worn, setWorn] = useState(false);
  const { colorway } = wardrobe.resolve({ productId: TEE, colorId: design.colorId })!;
  return (
    <div className={styles.page}>
      <div className={styles.stage}>
        <TeeStage design={design} worn={worn} />
        <Switch checked={worn} onChange={setWorn}>
          Show it on the mannequin
        </Switch>
      </div>
      <div className={styles.info}>
        <Breadcrumbs trail={[{ label: 'Lookbook', href: '/lookbook' }]} here={design.title} />
        <h1 className="display">{design.title}</h1>
        <p className={styles.by}>
          Drawn by <strong>{design.designer}</strong> on the tee in {colorway.label}
          {design.tryOns > 0 && `, tried on ${design.tryOns} ${design.tryOns === 1 ? 'time' : 'times'}`}
        </p>
        {design.description && <p className={styles.about}>{design.description}</p>}
        <div className={styles.actions}>
          <LikeButton design={design} />
          <ButtonLink href={`/shop/${TEE}?color=${colorway.id}`} tone="secondary" trailing="arrow">
            See the plain tee
          </ButtonLink>
        </div>
        <p className={styles.note}>Tees with a design on them are not for sale yet. The plain one is.</p>
        <section className={styles.photo} aria-labelledby="photo-title">
          <h2 id="photo-title">See it on you</h2>
          <PhotoFlow piece={{ variantId: design.variantId, name: design.title, colorLabel: colorway.label, offered: true }} />
        </section>
        <ReportDesign id={design.id} title={design.title} />
      </div>
    </div>
  );
}
