'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Segments, Switch } from '@/components/ui';
import { wardrobe } from '@/content';
import { ColorPicker } from '@/features/product/ColorPicker';
import { faceTo, useDragTurn } from '@/hooks/use-drag-turn';
import { useMounted } from '@/hooks/use-mounted';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { stillPath } from '@/features/studio/pieces';
import { hasWebGl } from '@/lib/webgl';
import { ARTBOARD, EXAMPLES, type Side } from './artboard';
import { BuyTee } from './BuyTee';
import styles from './Designer.module.css';
import { draft, type Sheets } from './draft';
import { Guides } from './guides/Guides';
import { useGuides } from './guides/settings';
import { StageBar } from './guides/StageBar';
import { Shirt } from './Shirt';
import { Toolbar } from './Toolbar';
import { useArtboard } from './use-artboard';
import { usePrint } from './use-print';

const DesignScene = dynamic(() => import('./DesignScene'), { ssr: false });
const TEE = 'anchor-tee';
/** Height of the shoulder point when the tee is on the mannequin, in metres. */
const WORN_SHOULDER = 1.533;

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

/** Waits for the browser, because an unfinished design is kept in its storage. */
export function Designer() {
  return useMounted() ? <Board /> : <div className={styles.waiting} aria-hidden />;
}

/** Draw on the left, see it printed on the cloth on the right. */
function Board() {
  const product = wardrobe.find(TEE)!;
  const [opening] = useState(() => draft.read());
  const [colorId, setColorId] = useState(
    () => product.colorways.find((c) => c.id === opening.colorId)?.id ?? product.colorways[0]!.id,
  );
  const [sizeId, setSizeId] = useState('m');
  const [side, setSide] = useState<Side>('front');
  const [worn, setWorn] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const board = useRef<HTMLCanvasElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const turn = useDragTurn(view);
  const still = useReducedMotion();
  const { print, draw, version } = usePrint(worn ? WORN_SHOULDER : 0);
  const zoom = useGuides((s) => s.zoom);
  const [sheets, setSheets] = useState<Sheets>(opening.sheets);
  const onChange = useCallback((next: Sheets) => setSheets(next), []);
  const artboard = useArtboard(board, side, { sheets: opening.sheets, example: EXAMPLES[0]!.id, onPrint: draw, onChange });
  const selection = wardrobe.resolve({ productId: TEE, colorId, sizeId })!;
  // The 3D tee is always shown in one size, because the print sits the same on all of them.
  const shown = wardrobe.resolve({ productId: TEE, colorId, sizeId: 'm' })!;
  useEffect(() => {
    const save = () => draft.write({ colorId, sheets });
    const timer = setTimeout(save, SAVE_AFTER_MS);
    // Leaving straight after a change must not lose it.
    addEventListener('pagehide', save);
    return () => {
      clearTimeout(timer);
      removeEventListener('pagehide', save);
    };
  }, [colorId, sheets]);
  const newest = useRef({ colorId, sheets });
  useEffect(() => {
    newest.current = { colorId, sheets };
  });
  useEffect(() => () => draft.write(newest.current), []);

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
            {print && !failed && hasWebGl() ? (
              <DesignScene
                selection={shown}
                print={print}
                version={version}
                worn={worn}
                turn={turn}
                still={still}
                onReady={() => setReady(true)}
                onFail={() => {
                  setReady(false);
                  setFailed(true);
                }}
              />
            ) : (
              <p className={styles.fallback}>
                This browser cannot show the 3D tee. Your design still works, and you can download it.
              </p>
            )}
          </div>
          <div className={styles.foot}>
            <Switch checked={worn} onChange={setWorn}>
              Show it on the mannequin
            </Switch>
            <p>Drag the tee to turn it</p>
          </div>
        </div>
        <BuyTee artboard={artboard} selection={selection} onSize={setSizeId} />
      </div>
    </div>
  );
}
