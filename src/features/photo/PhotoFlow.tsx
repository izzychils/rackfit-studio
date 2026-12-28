'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import { useAccount } from '@/features/auth/store';
import { useStudio } from '@/features/studio/store';
import { Capture } from './Capture';
import { OverlayPreview } from './overlay/OverlayPreview';
import styles from './PhotoFlow.module.css';
import type { TryOnPiece } from './piece';
import { PrivacyNote } from './PrivacyNote';
import { Progress } from './Progress';
import { ResultView } from './ResultView';
import { SendPanel, SignInPanel } from './SendPanel';
import { practicePhoto } from './practice';
import { usePhotos } from './store';

interface PhotoFlowProps {
  piece: TryOnPiece;
  /** What to lay over the photo in the browser. Absent for pieces without a cut-out picture. */
  outfit?: readonly Selection[];
  /** Opens the avatar. Absent for pieces that have no 3D shape. */
  onAvatar?: (() => void) | undefined;
}

/**
 * Photo in, preview out. A preview made on the device is always there; the AI
 * one is offered beside it when the site has Clothsy connected.
 */
export function PhotoFlow({ piece, outfit, onAvatar }: PhotoFlowProps) {
  const { photo, status, closed, loadStatus } = usePhotos((s) => s);
  const attempt = usePhotos((s) => s.attempts[piece.variantId]);
  const account = useAccount();
  const known = account !== undefined;
  const member = account?.id;
  // Signing in changes the answer, so it is asked again then.
  useEffect(() => {
    if (known) void loadStatus();
  }, [known, member, loadStatus]);

  const off = closed ?? (status?.mode === 'off' ? 'AI photo try-on is not connected on this site yet.' : null);
  const refused = off ?? (piece.offered ? null : `There is no AI photo try-on for ${piece.name} in ${piece.colorLabel}.`);
  if (!outfit && refused && attempt?.phase !== 'ready') return <Notice text={refused} onAvatar={onAvatar} />;

  return (
    <div className={styles.flow}>
      {attempt?.phase === 'ready' && photo ? (
        <ResultView view={attempt.view} photo={photo} piece={piece} onAvatar={onAvatar} />
      ) : attempt && attempt.phase !== 'ready' && photo ? (
        <Progress attempt={attempt} variantId={piece.variantId} photoUrl={photo.url} onAvatar={onAvatar} />
      ) : (
        <>
          {photo && outfit && <OverlayPreview photo={photo} pieces={outfit} />}
          {photo && !outfit && (
            // A local object URL. The image optimiser cannot and should not fetch it.
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.chosen} src={photo.url} alt="The photo you chose" width={photo.width} height={photo.height} />
          )}
          <Capture {...(outfit && { practice: () => practicePhoto(useStudio.getState().profile) })} />
          {photo && !photo.practice && refused && <p className={styles.quiet}>{refused}</p>}
          {photo?.practice && (
            <p className={styles.quiet}>
              This is our mannequin at the measurements in the studio, so there is nobody to make an AI picture of. Use a photo of
              a person for that.
            </p>
          )}
          {photo &&
            !photo.practice &&
            !refused &&
            status &&
            (status.signInFirst ? <SignInPanel /> : <SendPanel key={photo.url} piece={piece} status={status} />)}
        </>
      )}
      <PrivacyNote sends={!refused} />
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
