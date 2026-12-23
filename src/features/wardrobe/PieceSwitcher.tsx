import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Icon, IconButton } from '@/components/ui';
import type { Selection } from '@/domain/catalog/catalog';
import type { Category } from '@/domain/catalog/schema';
import { useMedia } from '@/hooks/use-media';
import { cn } from '@/lib/cn';
import { useCompanions } from '@/features/studio/companions';
import { useReportInset } from '@/features/studio/insets';
import { ROOMY } from '@/features/studio/panel-edge';
import { CATEGORY_LABEL, openCategories, piecesIn, stillPath, type Piece } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import styles from './PieceSwitcher.module.css';
import { letGo, warm } from './warm';

interface PieceSwitcherProps {
  selection: Selection;
  /** On small screens the pieces can start folded away behind the tabs. */
  folded?: boolean;
  /** Only pieces that can be tried on a photo. */
  photo?: boolean;
}

/** Whether there is room for the pieces beside the stage. Otherwise they go in the panel. */
export const useDocked = (): boolean => useMedia(ROOMY);

/**
 * Every piece in the shop, two presses away from any other. Pick a kind, pick a
 * piece, and it changes in place: no way back through the rack.
 */
export function PieceSwitcher({ selection, folded = false, photo = false }: PieceSwitcherProps) {
  const docked = useDocked();
  return docked ? <Dock {...{ selection, photo }} /> : <Drawer {...{ selection, folded, photo }} />;
}

function Dock({ selection, photo }: { selection: Selection; photo: boolean }) {
  const ref = useReportInset<HTMLElement>('pieces', () => 'left');
  const [category, setCategory] = useCategory(selection);
  return (
    <aside ref={ref} className={styles.dock} aria-label="Change the piece">
      <Kinds value={category} photo={photo} onPick={setCategory} />
      <Pieces category={category} selection={selection} />
      <Steps selection={selection} />
    </aside>
  );
}

function Drawer({ selection, folded, photo }: { selection: Selection; folded: boolean; photo: boolean }) {
  const [category, setCategory] = useCategory(selection);
  const [open, setOpen] = useState(!folded);
  return (
    <section className={styles.drawer} aria-label="Change the piece">
      <Kinds
        value={open ? category : null}
        photo={photo}
        onPick={(next) => {
          // Pressing the open kind again folds it away.
          setOpen(!folded || !open || next !== category);
          setCategory(next);
        }}
      />
      {open && <Pieces category={category} selection={selection} />}
    </section>
  );
}

/** Follows the piece on show, until the shopper looks at another kind. */
function useCategory({ product }: Selection): [Category, (category: Category) => void] {
  const [looking, setLooking] = useState({ from: product.id, category: product.category });
  const category = looking.from === product.id ? looking.category : product.category;
  return [category, (next) => setLooking({ from: product.id, category: next })];
}

interface KindsProps {
  value: Category | null;
  photo: boolean;
  onPick: (category: Category) => void;
}

function Kinds({ value, photo, onPick }: KindsProps) {
  const kinds = openCategories().filter((c) => !photo || piecesIn(c).some((p) => p.product.modes.includes('photo')));
  return (
    <div className={styles.kinds} role="group" aria-label="Kind of piece">
      {kinds.map((c) => (
        <button key={c} type="button" aria-pressed={c === value} onClick={() => onPick(c)}>
          {CATEGORY_LABEL[c]}
        </button>
      ))}
    </div>
  );
}

function Pieces({ category, selection }: { category: Category; selection: Selection }) {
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
  }, [category, current]);

  const pick = ({ product, colorway }: Piece) => swap({ productId: product.id, colorId: colorway.id });
  return (
    <ul ref={list} className={styles.pieces}>
      {onePerProduct(piecesIn(category)).map((piece) => {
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
