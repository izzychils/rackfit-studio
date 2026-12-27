import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui';
import type { PhotoStatus } from '@/domain/try-on/contract';
import { FAILURES } from '@/domain/try-on/failures';
import styles from './PhotoFlow.module.css';
import type { TryOnPiece } from './piece';
import { usePhotos } from './store';

/** Agreeing to send the photo to Clothsy. Give this a key per photo: consent is for one photo only. */
export function SendPanel({ piece, status }: { piece: TryOnPiece; status: PhotoStatus }) {
  const run = usePhotos((s) => s.run);
  const [adult, setAdult] = useState(false);
  const [rights, setRights] = useState(false);
  const none = status.remaining === 0;
  return (
    <section className={styles.send} aria-label="AI preview">
      <h2>Want it to look real?</h2>
      <p>Clothsy AI can make a picture of you wearing the {piece.name}. For that, your photo has to be sent to them.</p>
      {none ? (
        <p className={styles.problem} role="status">
          {FAILURES.QUOTA_REACHED.message}
        </p>
      ) : (
        <p className={styles.left}>
          {status.remaining === 1 ? 'This is your last try today.' : `You have ${status.remaining} tries left today.`}
        </p>
      )}
      <fieldset className={styles.consent}>
        <legend>Before it is sent</legend>
        <Check checked={adult} onChange={setAdult}>
          The person in this photo is 18 or older, and it is me or someone who agreed to this.
        </Check>
        <Check checked={rights} onChange={setRights}>
          I have the right to use this photo.
        </Check>
      </fieldset>
      <Button disabled={!adult || !rights || none} onClick={() => void run(piece.variantId)}>
        Send it and try on {piece.colorLabel}
      </Button>
    </section>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (value: boolean) => void; children: ReactNode }) {
  return (
    <label className={styles.check}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.currentTarget.checked)} />
      <span>{children}</span>
    </label>
  );
}
