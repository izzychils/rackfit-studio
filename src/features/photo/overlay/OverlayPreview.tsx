import { useEffect } from 'react';
import { Button, Chip, Segments, Slider } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import { placeOf } from '@/domain/catalog/kinds';
import { stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import type { PreparedPhoto } from '../prepare';
import { useInk } from './ink';
import styles from './OverlayPreview.module.css';
import { boxFor, inOrder, NO_NUDGE, pictureBox } from './place';
import { savePicture, type Layer } from './save';
import { useOverlay } from './store';
import { useHands } from './use-hands';

const share = (n: number) => `${n * 100}%`;

/**
 * The clothes laid over the shopper's own photo, right here in the browser.
 * Every kind of piece works and nothing is sent anywhere. It shows colour and
 * proportion, not how cloth would really fall.
 */
export function OverlayPreview({ photo, pieces }: { photo: PreparedPhoto; pieces: readonly Selection[] }) {
  const heightCm = useStudio((s) => s.profile.heightCm);
  const { stance, nudges, target, view, photo: known } = useOverlay();
  const { begin, setView, pick, grow, turn, hide, reset } = useOverlay.getState();
  const hands = useHands();
  const aspect = photo.height / photo.width;
  useEffect(() => begin(photo.url, aspect, heightCm), [begin, photo.url, aspect, heightCm]);

  const ordered = inOrder(pieces);
  const inks = useInk(ordered.map((p) => stillPath(p.product, p.colorway)));
  const layers = ordered.flatMap((piece): (Layer & { piece: Selection })[] => {
    const src = stillPath(piece.product, piece.colorway);
    const ink = inks.get(src);
    const nudge = nudges[placeOf(piece.product)] ?? NO_NUDGE;
    if (!ink || nudge.hidden) return [];
    const box = boxFor(piece, ink, stance, heightCm, nudge);
    return [
      {
        piece,
        src,
        picture: pictureBox(box, ink),
        middle: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        angle: nudge.angle,
      },
    ];
  });
  // A piece that was swapped out can still be the target. Then everything moves together.
  const chosen = pieces.find((p) => placeOf(p.product) === target);
  const nudge = (chosen && nudges[placeOf(chosen.product)]) ?? NO_NUDGE;
  const what = chosen ? chosen.product.name : 'everything';

  return (
    <div className={styles.overlay}>
      <div
        className={styles.stage}
        style={{ aspectRatio: `${photo.width} / ${photo.height}`, ['--shape' as string]: photo.width / photo.height }}
        role="group"
        tabIndex={0}
        aria-label={`${photo.practice ? 'The mannequin' : 'Your photo'} with ${pieces.map((p) => p.product.name).join(', ')} on it. Arrow keys move ${what}, plus and minus resize.`}
        {...hands}
      >
        {/* Local pictures of the shopper. The image optimiser cannot and should not fetch them. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.photo} src={photo.url} alt="" draggable={false} />
        {known === photo.url &&
          layers.map(({ piece, src, picture, middle, angle }) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={piece.product.id}
              src={src}
              alt=""
              draggable={false}
              data-on={chosen === piece}
              style={{
                left: share(picture.x),
                top: share(picture.y / aspect),
                width: share(picture.width),
                height: share(picture.height / aspect),
                transformOrigin: `${((middle.x - picture.x) / picture.width) * 100}% ${((middle.y - picture.y) / picture.height) * 100}%`,
                transform: `rotate(${angle}deg)`,
              }}
            />
          ))}
        <span className={styles.badge}>Approximate preview</span>
      </div>
      <p className={styles.hint}>Drag to move. Pinch, or use the slider, to resize.</p>

      <Segments
        name="photo-view"
        legend="What the photo shows"
        options={[
          { value: 'half', label: 'Top half' },
          { value: 'full', label: 'Whole body' },
        ]}
        value={view}
        onChange={(v) => setView(v, aspect, heightCm)}
      />
      <div className={styles.targets} role="group" aria-label="What to move">
        <Chip selected={!chosen} onClick={() => pick('all')}>
          Everything
        </Chip>
        {pieces.map((p) => (
          <Chip key={p.product.id} selected={chosen === p} onClick={() => pick(placeOf(p.product))}>
            {p.product.name}
          </Chip>
        ))}
      </div>
      <div className={styles.sliders}>
        <label>
          <span>Size</span>
          <Slider
            label={`Size of ${what}`}
            min={-60}
            max={60}
            value={Math.round(40 * Math.log2(chosen ? nudge.scale : stance.perCm / 0.0125))}
            valueText={`${Math.round(100 * (chosen ? nudge.scale : stance.perCm / 0.0125))}%`}
            onChange={(v) => grow(2 ** (v / 40) / (chosen ? nudge.scale : stance.perCm / 0.0125))}
          />
        </label>
        {chosen && (
          <label>
            <span>Turn</span>
            <Slider
              label={`Turn ${what}`}
              min={-45}
              max={45}
              value={nudge.angle}
              valueText={`${nudge.angle} degrees`}
              onChange={turn}
            />
          </label>
        )}
      </div>
      <div className={styles.buttons}>
        {chosen && (
          <>
            <Button tone="secondary" size="small" onClick={() => hide(!nudge.hidden)}>
              {nudge.hidden ? 'Show it' : 'Hide it'}
            </Button>
            <Button tone="secondary" size="small" onClick={reset}>
              Put it back
            </Button>
          </>
        )}
        <Button tone="secondary" size="small" icon="download" onClick={() => void savePicture(photo, layers)}>
          Save the picture
        </Button>
      </div>
      <p className={styles.note}>
        Made on your device: {photo.practice ? 'this picture' : 'this photo'} has not been sent anywhere. It shows the look, not
        the fit. For sizes, use the avatar.
      </p>
    </div>
  );
}
