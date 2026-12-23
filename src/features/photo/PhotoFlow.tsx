'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui';
import { Capture } from './Capture';
import styles from './PhotoFlow.module.css';
import type { TryOnPiece } from './piece';
import { PrivacyNote } from './PrivacyNote';
import { Progress } from './Progress';
import { ResultView } from './ResultView';
import { usePhotos } from './store';

interface PhotoFlowProps {
  piece: TryOnPiece;
  /** Opens the avatar. Absent for pieces that have no 3D shape. */
  onAvatar?: (() => void) | undefined;
}

/** Photo in, preview out: consent, sending, waiting and the result. */
export function PhotoFlow({ piece, onAvatar }: PhotoFlowProps) {
  const { photo, status, closed, loadStatus } = usePhotos((s) => s);
  const attempt = usePhotos((s) => s.attempts[piece.variantId]);
  useEffect(() => void loadStatus(), [loadStatus]);

  const off = closed ?? (status?.mode === 'off' ? 'Photo try-on is not connected on this site yet.' : null);
  if (off && attempt?.phase !== 'ready') return <Notice text={off} onAvatar={onAvatar} />;
  if (!piece.offered)
    return <Notice text={`There is no photo try-on for ${piece.name} in ${piece.colorLabel}.`} onAvatar={onAvatar} />;

  return (
    <div className={styles.flow}>
      {attempt?.phase === 'ready' && photo ? (
        <ResultView view={attempt.view} photo={photo} piece={piece} onAvatar={onAvatar} />
      ) : attempt && attempt.phase !== 'ready' && photo ? (
        <Progress attempt={attempt} variantId={piece.variantId} photoUrl={photo.url} onAvatar={onAvatar} />
      ) : (
        <Capture piece={piece} status={status} />
      )}
      <PrivacyNote />
    </div>
  );
}

function Notice({ text, onAvatar }: { text: string; onAvatar: (() => void) | undefined }) {
  return (
    <div className={styles.notice} role="status">
      <p>
        <strong>{text}</strong>
        {onAvatar && ' The avatar works without a photo and compares real measurements.'}
      </p>
      {onAvatar && (
        <Button icon="figure" onClick={onAvatar}>
          Use the avatar
        </Button>
      )}
    </div>
  );
}
