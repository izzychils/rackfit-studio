import { useRef, useState } from 'react';
import { Button, IconButton, Segments, TextField } from '@/components/ui';
import { cn } from '@/lib/cn';
import { EXAMPLES, FONTS, INKS, STAMPS } from './artboard';
import styles from './Toolbar.module.css';
import type { useArtboard } from './use-artboard';

type Artboard = ReturnType<typeof useArtboard>;

/** Everything that adds to the design or changes the picked piece of it. */
export function Toolbar({ artboard, onDownload }: { artboard: Artboard; onDownload: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [stamps, setStamps] = useState(false);
  const { picked } = artboard;
  return (
    <div className={styles.toolbar}>
      <div className={styles.examples} role="group" aria-label="Start from an example">
        <span aria-hidden>Start from</span>
        {[...EXAMPLES, { id: 'blank', label: 'Blank' }].map((e) => (
          <button key={e.id} type="button" onClick={() => artboard.start(e.id)} disabled={!artboard.ready}>
            {e.label}
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <Button size="small" tone="secondary" icon="text" onClick={() => artboard.addText('HELLO')} disabled={!artboard.ready}>
          Words
        </Button>
        <Button
          size="small"
          tone="secondary"
          icon="shape"
          aria-expanded={stamps}
          onClick={() => setStamps(!stamps)}
          disabled={!artboard.ready}
        >
          Stamps
        </Button>
        <Button size="small" tone="secondary" icon="image" onClick={() => file.current?.click()} disabled={!artboard.ready}>
          Picture
        </Button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(e) => {
            const chosen = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (chosen) void artboard.addPicture(chosen);
          }}
        />
        <span className={styles.gap} />
        <IconButton icon="undo" label="Undo" onClick={artboard.undo} disabled={artboard.count === 0} />
        <IconButton icon="download" label="Download artwork" onClick={onDownload} disabled={artboard.count === 0} />
      </div>

      {stamps && (
        <div className={styles.stamps}>
          {STAMPS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Add ${s.label.toLowerCase()} stamp`}
              onClick={() => artboard.addStamp(s.id)}
            >
              <svg viewBox="0 0 100 100" aria-hidden focusable={false}>
                <path d={s.path} />
              </svg>
            </button>
          ))}
        </div>
      )}

      {picked ? (
        <div className={styles.edit}>
          {picked.kind === 'text' && (
            <>
              <TextField label="Words" value={picked.text ?? ''} onChange={(e) => artboard.setText(e.currentTarget.value)} />
              <Segments
                name="font"
                legend="Lettering"
                options={FONTS.map((f) => ({ value: f.id, label: f.label }))}
                value={picked.fontId ?? null}
                onChange={artboard.setFont}
              />
            </>
          )}
          {picked.kind !== 'picture' && (
            <div className={styles.inks} role="group" aria-label="Ink">
              {INKS.map((ink) => (
                <button
                  key={ink}
                  type="button"
                  aria-label={`Ink ${ink}`}
                  aria-pressed={picked.fill === ink}
                  className={cn(styles.ink)}
                  style={{ background: ink }}
                  onClick={() => artboard.setFill(ink)}
                />
              ))}
            </div>
          )}
          <div className={styles.row}>
            <Button size="small" tone="ghost" onClick={() => artboard.resize(1.12)}>
              Bigger
            </Button>
            <Button size="small" tone="ghost" onClick={() => artboard.resize(0.89)}>
              Smaller
            </Button>
            <Button size="small" tone="ghost" onClick={() => artboard.nudge(0, -12)}>
              Up
            </Button>
            <Button size="small" tone="ghost" onClick={() => artboard.nudge(0, 12)}>
              Down
            </Button>
            <span className={styles.gap} />
            <IconButton icon="trash" label="Delete" onClick={artboard.remove} />
          </div>
        </div>
      ) : (
        <p className={styles.tip}>Pick anything on the shirt to move, resize or recolour it. Pictures stay in this browser.</p>
      )}
    </div>
  );
}
