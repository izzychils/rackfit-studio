import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Price } from '@/components/product/Price';
import { Icon, IconButton } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import { placeOf, type Place } from '@/domain/catalog/kinds';
import type { Category } from '@/domain/catalog/schema';
import { useMedia } from '@/hooks/use-media';
import { cn } from '@/lib/cn';
import { useCompanions } from '@/features/studio/companions';
import { useReportInset } from '@/features/studio/insets';
import { ROOMY } from '@/features/studio/panel-edge';
import { CATEGORY_LABEL, openCategories, piecesIn, stillPath, type Piece } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { ACCESSORY_LABEL, ACCESSORY_PLACES, usePicker } from './picker';
import styles from './PieceSwitcher.module.css';
import { letGo, warm } from './warm';

interface PieceSwitcherProps {
  selection: Selection;
  /** On small screens the pieces can start folded away behind the tabs. */
  folded?: boolean;
}

/** Whether there is room for the pieces beside the stage. Otherwise they go in the panel. */
export const useDocked = (): boolean => useMedia(ROOMY);

/**
 * Every piece in the shop, two presses away from any other. Pick a kind, pick a
 * piece, and it changes in place: no way back through the rack.
 */
export function PieceSwitcher({ selection, folded = false }: PieceSwitcherProps) {
  const docked = useDocked();
  return docked ? <Dock selection={selection} /> : <Drawer selection={selection} folded={folded} />;
}

function Dock({ selection }: { selection: Selection }) {
  const ref = useReportInset<HTMLElement>('pieces', () => 'left');
  const { category, place, look } = useLooking(selection);
  return (
    <aside ref={ref} id="piece-switcher" className={styles.dock} aria-label="Change the piece">
      <div className={styles.choose}>
        <Kinds value={category} onPick={look} />
        {category === 'accessories' && <Parts value={place} onPick={(p) => look('accessories', p)} />}
      </div>
      <Pieces category={category} place={place} selection={selection} />
      <Steps selection={selection} />
    </aside>
  );
}

function Drawer({ selection, folded }: { selection: Selection; folded: boolean }) {
  const { category, place, look } = useLooking(selection);
  const [open, setOpen] = useState(!folded);
  return (
    <section id="piece-switcher" className={styles.drawer} aria-label="Change the piece">
      <Kinds
        value={open ? category : null}
        onPick={(next) => {
          // Pressing the open kind again folds it away.
          setOpen(!folded || !open || next !== category);
          look(next);
        }}
      />
      {open && category === 'accessories' && <Parts value={place} onPick={(p) => look('accessories', p)} />}
      {open && <Pieces category={category} place={place} selection={selection} />}
    </section>
  );
}

/** Follows the piece on show, until the shopper looks at another kind. */
function useLooking({ product }: Selection) {
  const { looking, look } = usePicker();
  const own = looking?.from === product.id ? looking : null;
  return {
    category: own?.category ?? product.category,
    place: own?.place ?? null,
    look: (category: Category, place: Place | null = null) => look(product.id, category, place),
  };
}

interface KindsProps {
  value: Category | null;
  onPick: (category: Category) => void;
}

function Kinds({ value, onPick }: KindsProps) {
  return (
    <div className={styles.kinds} role="group" aria-label="Kind of piece">
      {openCategories().map((c) => (
        <button key={c} type="button" aria-pressed={c === value} onClick={() => onPick(c)}>
          {CATEGORY_LABEL[c]}
        </button>
      ))}
    </div>
  );
}

/** Hats, glasses and bags share a shelf in the shop, but not a place on the body. */
function Parts({ value, onPick }: { value: Place | null; onPick: (place: Place | null) => void }) {
  return (
    <div className={styles.parts} role="group" aria-label="Kind of accessory">
      <button type="button" aria-pressed={value === null} onClick={() => onPick(null)}>
        All
      </button>
      {ACCESSORY_PLACES.map((p) => (
        <button key={p} type="button" aria-pressed={value === p} onClick={() => onPick(p)}>
          {ACCESSORY_LABEL[p]}
        </button>
      ))}
    </div>
  );
}

interface PiecesProps {
  category: Category;
  place: Place | null;
  selection: Selection;
}

function Pieces({ category, place, selection }: PiecesProps) {
  const swap = useStudio((s) => s.swap);
  const fitting = useStudio((s) => s.stage === 'fitting');
  const companions = useCompanions();
  const list = useRef<HTMLUListElement>(null);
  const current = selection.product.id;

  // Brings the chosen piece into view without moving the page.
  useEffect(() => {
    const box = list.current;
    const chosen = box?.querySelector<HTMLElement>('[aria-current]');
    if (!box || !chosen) return;
    box.scrollTo({
      left: chosen.offsetLeft - (box.clientWidth - chosen.offsetWidth) / 2,
      top: chosen.offsetTop - (box.clientHeight - chosen.offsetHeight) / 2,
      behavior: 'smooth',
    });
  }, [category, place, current]);

  const pick = ({ product, colorway }: Piece) => swap({ productId: product.id, colorId: colorway.id });
  const pieces = onePerProduct(piecesIn(category));
  const inPlace = place === null ? [] : pieces.filter((p) => placeOf(p.product) === place);
  return (
    <ul ref={list} className={styles.pieces}>
      {(inPlace.length > 0 ? inPlace : pieces).map((piece) => {
        const { product, colorway } = piece;
        const chosen = product.id === current;
        const worn = fitting ? companions.find((c) => c.product.id === product.id) : undefined;
        const shown = chosen ? selection.colorway : (worn?.colorway ?? colorway);
        return (
          <li key={product.id}>
            <button
              type="button"
              className={cn(styles.piece, worn && styles.worn)}
              aria-current={chosen || undefined}
              onPointerEnter={() => warm(product.id)}
              onPointerLeave={letGo}
              onClick={() => pick({ ...piece, colorway: shown })}
            >
              <Image src={stillPath(product, shown)} alt="" width={128} height={128} sizes="96px" />
              <span>{product.name}</span>
              <small>
                <Price price={product.price} brief />
              </small>
              {worn && (
                <span className={styles.on}>
                  <Icon name="check" size={12} />
                  <span className="sr-only">, being worn</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** A short category hangs every colour on the rail. Here one picture per piece is enough. */
const onePerProduct = (pieces: readonly Piece[]): Piece[] =>
  pieces.filter((p, i) => pieces.findIndex((q) => q.product.id === p.product.id) === i);

function Steps({ selection }: { selection: Selection }) {
  const swap = useStudio((s) => s.swap);
  const pieces = onePerProduct(piecesIn(selection.product.category));
  const at = pieces.findIndex((p) => p.product.id === selection.product.id);
  const step = (by: number) => {
    const next = pieces[(at + by + pieces.length) % pieces.length];
    if (next) swap({ productId: next.product.id, colorId: next.colorway.id });
  };
  if (pieces.length < 2) return null;
  return (
    <div className={styles.steps}>
      <IconButton icon="back" label="Previous piece" onClick={() => step(-1)} />
      <p className="numeric">
        {at + 1} of {pieces.length}
      </p>
      <IconButton icon="next" label="Next piece" onClick={() => step(1)} />
    </div>
  );
}
