import { useState } from 'react';
import { Button } from '@/components/ui';
import { wardrobe } from '@/content';
import { Failed, Notice } from '../parts/Notice';
import { useAction } from '../use-resource';
import { importPieces, type ImportProgress, type ImportResult } from './import-pieces';
import styles from './products.module.css';

/** Puts the pieces this site has 3D shapes for into the API, so they can be priced and managed. */
export function ImportPieces({ onDone }: { onDone: () => void }) {
  const { busy, error, run } = useAction();
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const start = () => {
    setResult(null);
    void run(async () => setResult(await importPieces(setProgress))).then(() => {
      setProgress(null);
      onDone();
    });
  };

  return (
    <section className={styles.import} aria-labelledby="import-title">
      <div>
        <h2 id="import-title">Studio pieces</h2>
        <p>
          The studio has {wardrobe.products.length} pieces with 3D shapes. Add the ones that are missing here, with their colours,
          sizes and garment pictures. They come with sample prices and no stock, so nobody can buy them until you set both. What
          you already have is not changed.
        </p>
      </div>
      <Button tone="secondary" icon="layers" disabled={busy} onClick={start}>
        {busy ? 'Adding…' : 'Add the studio pieces'}
      </Button>
      {progress && (
        <div className={styles.progress} role="status">
          <progress value={progress.done} max={progress.total} aria-label="Pieces added" />
          <p className="numeric">
            {progress.done} of {progress.total}. {progress.now}
          </p>
        </div>
      )}
      {error && <Failed error={error} />}
      {result && (
        <Notice tone={result.problems.length > 0 ? 'alert' : 'good'}>
          {result.added === 0 && result.pictures === 0 && result.problems.length === 0
            ? 'Everything was already here.'
            : `Added ${result.added} ${result.added === 1 ? 'product' : 'products'} and ${result.pictures} ${result.pictures === 1 ? 'picture' : 'pictures'}.`}
          {result.problems.length > 0 && (
            <ul>
              {result.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
              <li>Press the button again to try the rest.</li>
            </ul>
          )}
        </Notice>
      )}
    </section>
  );
}
