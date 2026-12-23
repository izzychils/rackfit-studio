import { useState } from 'react';
import { Button } from '@/components/ui';
import type { TryOnView } from '@/domain/try-on/contract';
import type { TryOnPiece } from './piece';
import type { PreparedPhoto } from './prepare';
import styles from './ResultView.module.css';
import { usePhotos } from './store';

/** Before and after, with the label that says what "after" is. */
export function ResultView({
  view,
  photo,
  piece,
  onAvatar,
}: {
  view: TryOnView;
  photo: PreparedPhoto;
  piece: TryOnPiece;
  onAvatar: (() => void) | undefined;
}) {
  const [split, setSplit] = useState(50);
  const [broken, setBroken] = useState(false);
  const { discard, recheck } = usePhotos((s) => s);
  const { variantId, name, colorLabel } = piece;

  if (broken || !view.imageUrl) {
    return (
      <div className={styles.broken} role="alert">
        <p>The finished picture did not load.</p>
        <Button onClick={() => setBroken(false)}>Load it again</Button>
        <Button tone="secondary" onClick={() => discard(variantId)}>
          Start again
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.result}>
      <figure>
        <div
          className={styles.compare}
          style={{ aspectRatio: `${photo.width} / ${photo.height}`, ['--split' as string]: `${split}%` }}
        >
          {/* Private, per-session images. They must not pass through the public image optimiser. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={view.imageUrl}
            alt={`AI preview of the ${name} in ${colorLabel} on your photo`}
            onError={() => {
              setBroken(true);
              // The server knows why: expired, cleared, or just a dropped connection.
              void recheck(variantId);
            }}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.before} src={photo.url} alt="Your original photo" />
          <span className={styles.handle} aria-hidden />
          <input
            type="range"
            min={0}
            max={100}
            value={split}
            aria-label="Reveal the preview"
            aria-valuetext={`${100 - split}% preview`}
            onChange={(e) => setSplit(Number(e.currentTarget.value))}
          />
          <span className={styles.tag} data-side="before">
            Your photo
          </span>
          <span className={styles.tag} data-side="after">
            {view.simulated ? 'Simulated' : 'AI visual preview'}
          </span>
        </div>
        <figcaption>
          {view.simulated ? (
            <strong>This is a development stand-in. Clothsy was not called.</strong>
          ) : (
            <>
              <strong>
                {name}, {colorLabel}.
              </strong>{' '}
              Made with Clothsy AI. It shows the look, not the size: it was not told which size you chose.
            </>
          )}
        </figcaption>
      </figure>
      {onAvatar && (
        <Button icon="figure" onClick={onAvatar}>
          Compare sizes on the avatar
        </Button>
      )}
      <Button tone="secondary" onClick={() => discard(variantId)}>
        Discard this result
      </Button>
    </div>
  );
}
