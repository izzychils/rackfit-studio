import { useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui';
import type { PhotoStatus } from '@/domain/try-on/contract';
import { FAILURES } from '@/domain/try-on/failures';
import { CameraCapture } from './CameraCapture';
import styles from './PhotoFlow.module.css';
import type { TryOnPiece } from './piece';
import { preparePhoto } from './prepare';
import { usePhotos } from './store';

/** Choosing a photo and agreeing to send it. */
export function Capture({ piece, status }: { piece: TryOnPiece; status: PhotoStatus | null }) {
  const photo = usePhotos((s) => s.photo);
  const { usePhoto: keepPhoto, run } = usePhotos((s) => s);
  const [camera, setCamera] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [adult, setAdult] = useState(false);
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const id = useId();
  const none = status?.remaining === 0;

  const take = async (source: Blob) => {
    setCamera(false);
    setProblem(null);
    setBusy(true);
    try {
      keepPhoto(await preparePhoto(source));
      // Consent is for one particular photo, so a new one asks again.
      setAdult(false);
      setRights(false);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (camera) return <CameraCapture onCapture={(p) => void take(p)} onClose={() => setCamera(false)} />;

  const picker = (
    <input
      ref={file}
      id={id}
      type="file"
      // Safari turns an iPhone's HEIC into a JPEG when only these two are listed.
      accept="image/jpeg,image/png"
      className="sr-only"
      tabIndex={-1}
      aria-label="Choose a photo"
      onChange={(e) => {
        const chosen = e.currentTarget.files?.[0];
        // Clearing it lets the same file be chosen again after an error.
        e.currentTarget.value = '';
        if (chosen) void take(chosen);
      }}
    />
  );

  return (
    <>
      {picker}
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      {none && (
        <p className={styles.problem} role="status">
          {FAILURES.QUOTA_REACHED.message}
        </p>
      )}
      {photo ? (
        <div className={styles.review}>
          {/* A local object URL. The image optimiser cannot and should not fetch it. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt="The photo you chose" width={photo.width} height={photo.height} />
          <fieldset className={styles.consent}>
            <legend>Before it is sent</legend>
            <Check checked={adult} onChange={setAdult}>
              The person in this photo is 18 or older, and it is me or someone who agreed to this.
            </Check>
            <Check checked={rights} onChange={setRights}>
              I have the right to use this photo.
            </Check>
          </fieldset>
          {status && !none && (
            <p className={styles.left}>
              {status.remaining === 1 ? 'This is your last try today.' : `You have ${status.remaining} tries left today.`}
            </p>
          )}
          <Button disabled={!adult || !rights || none} onClick={() => void run(piece.variantId)}>
            Send it and try on {piece.colorLabel}
          </Button>
          <div className={styles.pair}>
            <Button tone="secondary" onClick={() => setCamera(true)}>
              Retake
            </Button>
            <Button tone="secondary" onClick={() => file.current?.click()}>
              Choose another
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.start}>
          <p>Use one clear photo of one adult, facing the camera, with the top of the body in view.</p>
          <Button icon="camera" disabled={busy} onClick={() => setCamera(true)}>
            Open the camera
          </Button>
          <Button tone="secondary" icon="upload" disabled={busy} onClick={() => file.current?.click()}>
            {busy ? 'Reading the photo' : 'Upload a photo'}
          </Button>
        </div>
      )}
    </>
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
