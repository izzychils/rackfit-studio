import { useState } from 'react';
import { Button } from '@/components/controls';
import { toVariantId, type Selection } from '@/domain/catalog/catalog';
import type { TryOnView } from '@/domain/try-on/contract';
import { useStudio } from '@/features/studio/store';
import type { PreparedPhoto } from './prepare';
import styles from './ResultView.module.css';
import { usePhotos } from './store';

/** Before and after, with the label that says what "after" is. */
export function ResultView({ view, photo, selection }: { view: TryOnView; photo: PreparedPhoto; selection: Selection }) {
  const { product, colorway } = selection;
  const [split, setSplit] = useState(50);
  const [broken, setBroken] = useState(false);
  const discard = usePhotos((s) => s.discard);
  const enterRoom = useStudio((s) => s.enterRoom);
  const variantId = toVariantId(product.id, colorway.id);

  if (broken || !view.imageUrl) {
    return (
      <div className={styles.broken} role="alert">
        <p>The finished image could not be loaded. It may have expired.</p>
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
            alt={`AI preview of the ${product.name} in ${colorway.label} on your photo`}
            onError={() => setBroken(true)}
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
                {product.name}, {colorway.label}.
              </strong>{' '}
              Made with Clothsy AI. It shows the look, not the size: it was not told which size you chose.
            </>
          )}
        </figcaption>
      </figure>
      {product.modes.includes('fit') && (
        <Button icon="figure" onClick={() => enterRoom('avatar')}>
          Compare sizes on the avatar
        </Button>
      )}
      <Button tone="secondary" onClick={() => discard(variantId)}>
        Discard this result
      </Button>
    </div>
  );
}
