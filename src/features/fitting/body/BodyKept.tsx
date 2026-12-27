'use client';

import { useEffect } from 'react';
import { Button, ButtonLink } from '@/components/ui';
import { MORPHS } from '@/domain/avatar/profile';
import { formatLength } from '@/domain/measurements';
import { useKeptBody } from '@/features/studio/kept-body';
import styles from './BodyKept.module.css';

const NAME = { chest: 'Chest', waist: 'Waist', hip: 'Hip', shoulder: 'Shoulder' } as const;

/** What the account knows about a body, and the way to make it forget. */
export function BodyKept() {
  const { kept, busy, problem, load, remove } = useKeptBody();
  useEffect(() => {
    if (kept === undefined) void load().catch(() => useKeptBody.setState({ problem: 'Your measurements did not load.' }));
  }, [kept, load]);
  return (
    <>
      {kept ? (
        <dl className={styles.numbers}>
          {MORPHS.map((m) => (
            <div key={m}>
              <dt>{NAME[m]}</dt>
              <dd className="numeric">{formatLength(kept.profile.dimensions[m], kept.unit)}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{problem ?? 'No measurements saved. Set them in the fitting room and press “Save to my account”.'}</p>
      )}
      <div className={styles.actions}>
        <ButtonLink href="/studio" tone="secondary" size="small" trailing="arrow">
          Open the studio
        </ButtonLink>
        {kept && (
          <Button tone="ghost" size="small" icon="trash" disabled={busy} onClick={() => void remove()}>
            Delete my measurements
          </Button>
        )}
      </div>
    </>
  );
}
