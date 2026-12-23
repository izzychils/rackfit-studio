'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { Segments, Switch } from '@/components/ui';
import { wardrobe } from '@/content';
import { ColorPicker } from '@/features/product/ColorPicker';
import { faceTo, useDragTurn } from '@/hooks/use-drag-turn';
import { useMounted } from '@/hooks/use-mounted';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { stillPath } from '@/features/studio/pieces';
import { hasWebGl } from '@/lib/webgl';
import { ARTBOARD, EXAMPLES, type Side } from './artboard';
import styles from './Designer.module.css';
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

/** Draw on the left, see it printed on the cloth on the right. */
export function Designer() {
  const product = wardrobe.find(TEE)!;
  const [colorId, setColorId] = useState(product.colorways[0]!.id);
  const [side, setSide] = useState<Side>('front');
  const [worn, setWorn] = useState(false);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const board = useRef<HTMLCanvasElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const turn = useDragTurn(view);
  const still = useReducedMotion();
  const mounted = useMounted();
  const { print, draw, version } = usePrint(worn ? WORN_SHOULDER : 0);
  const artboard = useArtboard(board, side, draw, EXAMPLES[0]!.id);
  const selection = wardrobe.resolve({ productId: TEE, colorId, sizeId: 'm' })!;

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
        <div className={styles.paper}>
          <div className={styles.print} data-dark={colorId !== 'chalk'}>
            <Shirt color={selection.colorway.hex} side={side} className={styles.shirt!} />
            <canvas
              ref={board}
              width={ARTBOARD.width}
              height={ARTBOARD.height}
              aria-label={`Artwork for the ${side} of the tee`}
            />
            {artboard.ready && artboard.count === 0 && <p className={styles.empty}>Add some words, a stamp or a picture</p>}
          </div>
        </div>
        <Toolbar artboard={artboard} onDownload={download} />
      </div>
      <div className={styles.view}>
        <div ref={view} className={styles.stage}>
          {!ready && (
            <Image className={styles.still} src={stillPath(product, selection.colorway)} alt="" width={640} height={640} />
          )}
          {mounted && print && !failed && hasWebGl() ? (
            <DesignScene
              selection={selection}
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
              {mounted && 'This browser cannot show the 3D tee. Your design still works, and you can download it.'}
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
    </div>
  );
}
