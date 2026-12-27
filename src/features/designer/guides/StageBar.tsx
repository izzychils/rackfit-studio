import { Button, Chip, IconButton } from '@/components/ui';
import type { Artboard } from '../use-artboard';
import styles from './StageBar.module.css';
import { useGuides, ZOOMS } from './settings';

/** Everything about the board itself: guides, zoom, and taking changes back. */
export function StageBar({ artboard }: { artboard: Artboard }) {
  const { grid, snap, rulers, zoom, toggle, zoomBy } = useGuides();
  return (
    <div className={styles.bar} role="toolbar" aria-label="Drawing board">
      <div className={styles.group}>
        <Chip selected={grid} onClick={() => toggle('grid')}>
          Grid
        </Chip>
        <Chip selected={snap} onClick={() => toggle('snap')}>
          Snap
        </Chip>
        <Chip selected={rulers} onClick={() => toggle('rulers')}>
          Rulers
        </Chip>
      </div>
      <div className={styles.group}>
        <IconButton icon="minus" label="Zoom out" disabled={zoom === ZOOMS[0]} onClick={() => zoomBy(-1)} />
        <span className={`${styles.zoom} numeric`} role="status" aria-label={`Zoom ${zoom * 100}%`}>
          {zoom * 100}%
        </span>
        <IconButton icon="plus" label="Zoom in" disabled={zoom === ZOOMS.at(-1)} onClick={() => zoomBy(1)} />
      </div>
      <div className={styles.group}>
        <IconButton icon="undo" label="Undo" onClick={artboard.undo} disabled={!artboard.canUndo} />
        <IconButton icon="redo" label="Redo" onClick={artboard.redo} disabled={!artboard.canRedo} />
        <Button size="small" tone="ghost" onClick={artboard.reset} disabled={!artboard.ready || artboard.count === 0}>
          Clear side
        </Button>
      </div>
    </div>
  );
}
