'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, ButtonLink, EmptyState, Skeleton } from '@/components/ui';
import { SignInFirst } from '@/features/auth/SignInFirst';
import { useAccount } from '@/features/auth/store';
import { designApi } from '@/features/designs/api';
import { messageOf } from '@/lib/api';
import { Designer } from './Designer';
import { sheetsSchema } from './draft';
import type { SavedTee } from './SaveTee';

/** Brings a saved design back to the board. */
export function OpenDesign({ id }: { id: string }) {
  const account = useAccount();
  const [tee, setTee] = useState<SavedTee | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const load = useCallback(
    () =>
      designApi.read(id).then(
        (d) => {
          const sheets = sheetsSchema.safeParse(d.artwork).data;
          if (sheets) setTee({ ...d, sheets });
          else setFailure('Its artwork could not be read.');
        },
        (error: unknown) => setFailure(messageOf(error)),
      ),
    [id],
  );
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
      <SignInFirst icon="lock" title="Sign in to open this design">
        Only the person who drew it can change it.
      </SignInFirst>
    );
  if (tee) return <Designer saved={tee} />;
  if (!failure) return <Skeleton height={480} />;
  return (
    <EmptyState
      icon="alert"
      title="This design did not open"
      action={
        <>
          <Button onClick={retry}>Try again</Button>
          <ButtonLink href="/my-designs" tone="secondary">
            All your designs
          </ButtonLink>
        </>
      }
    >
      {failure}
    </EmptyState>
  );
}
