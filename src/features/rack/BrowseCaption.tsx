import { Price } from '@/components/product/Price';
import { Button, IconButton } from '@/components/ui';
import { useReportInset } from '@/features/studio/insets';
import { isShelved, piecesIn } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { useTurntable } from '@/features/studio/turntable';
import styles from './BrowseCaption.module.css';

/**
 * Everything the 3D rack can do, as ordinary HTML controls. The canvas is
 * hidden from assistive technology because this says the same thing.
 */
export function BrowseCaption() {
  const ref = useReportInset<HTMLElement>('caption', () => 'bottom');
  const category = useStudio((s) => s.category);
  const position = useStudio((s) => s.position[s.category]);
  const facing = useStudio((s) => s.facing);
  const ready = useStudio((s) => s.ready);
  const { moveTo, tapPiece, tryOn } = useStudio.getState();
  const pieces = piecesIn(category);
  const faced = facing === null ? undefined : pieces[facing];
  const shelved = isShelved(category);

  const tap = (index: number) => {
    useTurntable.getState().reset();
    tapPiece(index);
  };

  return (
    <section ref={ref} className={styles.caption} aria-label={shelved ? 'Shelf' : 'Rack'}>
      <ul className={styles.pieces}>
        {pieces.map((piece, i) => (
          <li key={piece.id}>
            <button
              type="button"
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) moveTo(i);
              }}
              onClick={() => tap(i)}
            >
              {facing === i ? 'Open ' : ''}
              {piece.product.name}, {piece.colorway.label}, <Price price={piece.product.price} />
            </button>
          </li>
        ))}
      </ul>

      <div className={styles.lead}>
        {faced && facing !== null ? (
          <div className={styles.faced}>
            <button type="button" className={styles.name} onClick={() => tap(facing)}>
              <strong>{faced.product.name}</strong>
              <span>
                {faced.colorway.label}, <Price price={faced.product.price} brief />
              </span>
            </button>
            {faced.product.modes.includes('avatar') && (
              <Button icon="figure" onClick={() => tryOn({ productId: faced.product.id, colorId: faced.colorway.id })}>
                Try it on
              </Button>
            )}
          </div>
        ) : (
          // Until the page is live, do not invite a tap that would do nothing.
          <p className={styles.hint}>
            {!ready ? 'Getting the rack ready.' : shelved ? 'Tap one to bring it forward.' : 'Tap a piece to turn it.'}
            <br />
            {ready && 'Tap again to look closer.'}
          </p>
        )}
      </div>

      {!shelved && (
        <div className={styles.steps}>
          <IconButton icon="back" label="Previous piece" disabled={position === 0} onClick={() => moveTo(position - 1)} />
          <p className={`${styles.count} numeric`}>
            {position + 1} of {pieces.length}
          </p>
          <IconButton
            icon="next"
            label="Next piece"
            disabled={position === pieces.length - 1}
            onClick={() => moveTo(position + 1)}
          />
        </div>
      )}

      <p className="sr-only" role="status">
        {faced ? `${faced.product.name} in ${faced.colorway.label} is facing you.` : ''}
      </p>
    </section>
  );
}
