'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Segments, Switch } from '@/components/ui';
import { wardrobe } from '@/content';
import { ColorPicker } from '@/features/product/ColorPicker';
import { angleOf, faceTo, useDragTurn } from '@/hooks/use-drag-turn';
import { useMounted } from '@/hooks/use-mounted';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { stillPath } from '@/features/studio/pieces';
import { hasWebGl } from '@/lib/webgl';
import { ARTBOARD, EXAMPLES, TEE, WORN_SHOULDER, type Side } from './artboard';
import styles from './Designer.module.css';
import { draft, unsaved, type Sheets, type Work } from './draft';
import { Guides } from './guides/Guides';
import { useGuides } from './guides/settings';
import { StageBar } from './guides/StageBar';
import { SaveTee, type SavedTee } from './SaveTee';
import { Shirt } from './Shirt';
import { Toolbar } from './Toolbar';
import { useArtboard } from './use-artboard';
import { usePrint } from './use-print';

const DesignScene = dynamic(() => import('./DesignScene'), { ssr: false });
const DesignDrawn = dynamic(() => import('./DesignDrawn'), { ssr: false });

const OPTIONS = [
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
] as const;

/** A hundredth of the area at a time, or a tenth with Shift. */
const ARROWS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-0.01, 0],
  ArrowRight: [0.01, 0],
  ArrowUp: [0, -0.01],
  ArrowDown: [0, 0.01],
};
const SAVE_AFTER_MS = 500;

interface DesignerProps {
  /** A design from the account. Without one it is the unfinished design in this browser. */
  saved?: SavedTee;
}

/** Waits for the browser, because unfinished work is kept in its storage. */
export function Designer({ saved }: DesignerProps) {
  return useMounted() ? <Board from={saved ?? null} /> : <div className={styles.waiting} aria-hidden />;
}

/** What is on the board when the page opens. Changes that were never saved win. */
function opening(from: SavedTee | null): Work {
  if (!from) return draft.read();
  const edit = unsaved.read();
  return edit?.id === from.id ? edit.work : from;
}

/** Draw on the left, see it printed on the cloth on the right. */
function Board({ from }: { from: SavedTee | null }) {
  const product = wardrobe.find(TEE)!;
  const [start] = useState(() => opening(from));
  const [saved, setSaved] = useState(from);
  const [words, setWords] = useState({ title: start.title, description: start.description });
  const [colorId, setColorId] = useState(
    () => product.colorways.find((c) => c.id === start.colorId)?.id ?? product.colorways[0]!.id,
  );
  const [side, setSide] = useState<Side>('front');
  const [worn, setWorn] = useState(false);
  const [failed, setFailed] = useState<'3d' | 'both' | null>(null);
  const [ready, setReady] = useState(false);
  const board = useRef<HTMLCanvasElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const turn = useDragTurn(view);
  const angle = useMemo(() => angleOf(turn), [turn]);
  const still = useReducedMotion();
  const { print, draw, version } = usePrint(worn ? WORN_SHOULDER : 0);
  const zoom = useGuides((s) => s.zoom);
  const [sheets, setSheets] = useState<Sheets>(start.sheets);
  const onChange = useCallback((next: Sheets) => setSheets(next), []);
  const artboard = useArtboard(board, side, { sheets: start.sheets, example: EXAMPLES[0]!.id, onPrint: draw, onChange });
  const selection = wardrobe.resolve({ productId: TEE, colorId })!;
  const keep = useCallback(() => {
    const work: Work = { colorId, sheets, ...words };
    if (!saved) return draft.write(work);
    const same =
      saved.colorId === colorId &&
      saved.title === words.title.trim() &&
      saved.description === words.description.trim() &&
      JSON.stringify(saved.sheets) === JSON.stringify(sheets);
    if (same) unsaved.clear();
    else unsaved.write({ id: saved.id, work });
  }, [colorId, sheets, words, saved]);
  useEffect(() => {
    const timer = setTimeout(keep, SAVE_AFTER_MS);
    // Leaving straight after a change must not lose it.
    addEventListener('pagehide', keep);
    return () => {
      clearTimeout(timer);
      removeEventListener('pagehide', keep);
    };
  }, [keep]);
  const newest = useRef(keep);
  useEffect(() => {
    newest.current = keep;
  });
  useEffect(() => () => newest.current(), []);

  const onSaved = (tee: SavedTee) => {
    if (!saved) {
      // The unfinished design has a home now, so the next visit starts something new.
      draft.clear();
      window.history.replaceState(null, '', `/design?id=${encodeURIComponent(tee.id)}`);
    }
    // The example that a new board starts with counts as drawn once it is saved.
    setSheets((now) => (now.front || now.back ? now : tee.sheets));
    setSaved(tee);
  };

  const paper = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Zooming in keeps the middle of the print in view.
    const p = paper.current;
    if (p) p.scrollTo((p.scrollWidth - p.clientWidth) / 2, (p.scrollHeight - p.clientHeight) / 2);
  }, [zoom]);

  const press = (e: KeyboardEvent<HTMLElement>) => {
    // While words are being typed on the shirt, the keys belong to them.
    if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
    const arrow = ARROWS[e.key];
    const command = e.ctrlKey || e.metaKey;
    if (arrow && artboard.picked) artboard.nudge(arrow[0] * (e.shiftKey ? 10 : 1), arrow[1] * (e.shiftKey ? 10 : 1));
    else if ((e.key === 'Delete' || e.key === 'Backspace') && artboard.picked) artboard.remove();
    else if (command && e.key.toLowerCase() === 'z') (e.shiftKey ? artboard.redo : artboard.undo)();
    else if (command && e.key.toLowerCase() === 'y') artboard.redo();
    else return;
    e.preventDefault();
  };

  const fail = (how: '3d' | 'both') => () => {
    setReady(false);
    setFailed(how);
  };
  const shown = { selection, version, worn, onReady: () => setReady(true) };

  const showSide = (next: Side) => {
    setSide(next);
    // The shirt turns to the side being drawn on.
    faceTo(turn, next === 'front' ? 0 : Math.PI);
  };
  const download = () => {
    const url = artboard.toPng();
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = `rackfit-tee-${side}.png`;
    link.click();
  };

  return (
    <div className={styles.designer}>
      <div className={styles.board}>
        <div className={styles.head}>
          <Segments name="side" legend="Side to design" options={OPTIONS} value={side} onChange={showSide} />
          <ColorPicker product={product} value={colorId} onChange={setColorId} />
        </div>
        <StageBar artboard={artboard} />
        <div
          ref={paper}
          className={styles.paper}
          data-zoomed={zoom > 1}
          style={{ ['--zoom' as string]: zoom }}
          tabIndex={0}
          role="group"
          aria-label="Drawing board. Arrow keys move the piece that is picked."
          onKeyDown={press}
        >
          <div className={styles.sheet}>
            <div className={styles.print} data-dark={colorId !== 'chalk'}>
              <Shirt color={selection.colorway.hex} side={side} className={styles.shirt!} />
              <canvas
                ref={board}
                width={ARTBOARD.width}
                height={ARTBOARD.height}
                aria-label={`Artwork for the ${side} of the tee`}
              />
              <Guides />
              {artboard.ready && artboard.count === 0 && <p className={styles.empty}>Add some words, a stamp or a picture</p>}
            </div>
          </div>
        </div>
        <Toolbar artboard={artboard} onDownload={download} />
      </div>
      <div className={styles.side}>
        <div className={styles.view}>
          <div ref={view} className={styles.stage}>
            {!ready && (
              <Image className={styles.still} src={stillPath(product, selection.colorway)} alt="" width={640} height={640} />
            )}
            {print && failed === null && hasWebGl() ? (
              <DesignScene {...shown} print={print} turn={turn} still={still} onFail={fail('3d')} />
            ) : print && failed !== 'both' ? (
              <DesignDrawn
                {...shown}
                print={print}
                angle={angle}
                label={`Your design on the ${selection.colorway.label} tee`}
                onFail={fail('both')}
              />
            ) : (
              <p className={styles.fallback}>The tee did not load. Your design is safe, and you can still download it.</p>
            )}
          </div>
          <div className={styles.foot}>
            <Switch checked={worn} onChange={setWorn}>
              Show it on the mannequin
            </Switch>
            <p>Drag the tee to turn it</p>
          </div>
        </div>
        <SaveTee
          artboard={artboard}
          colorId={colorId}
          still={stillPath(product, selection.colorway)}
          {...words}
          onWords={(next) => setWords((now) => ({ ...now, ...next }))}
          saved={saved}
          onSaved={onSaved}
        />
      </div>
    </div>
  );
}
