import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { CameraCapture } from './CameraCapture';
import styles from './PhotoFlow.module.css';
import { preparePhoto, type PreparedPhoto } from './prepare';
import { usePhotos } from './store';

interface CaptureProps {
  /** Makes a picture to try the room with. Absent where there is nothing to lay over it. */
  practice?: () => Promise<PreparedPhoto>;
}

/** Taking or choosing a photo. It is only kept in this tab until somebody agrees to send it. */
export function Capture({ practice }: CaptureProps) {
  const photo = usePhotos((s) => s.photo);
  const keepPhoto = usePhotos((s) => s.usePhoto);
  const [camera, setCamera] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const id = useId();

  const take = async (make: () => Promise<PreparedPhoto>) => {
    setCamera(false);
    setProblem(null);
    setBusy(true);
    try {
      keepPhoto(await make());
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (camera) return <CameraCapture onCapture={(p) => void take(() => preparePhoto(p))} onClose={() => setCamera(false)} />;

  return (
    <>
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
          if (chosen) void take(() => preparePhoto(chosen));
        }}
      />
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      {photo ? (
        <div className={styles.pair}>
          <Button tone="secondary" icon="camera" onClick={() => setCamera(true)}>
            {photo.practice ? 'Camera' : 'Retake'}
          </Button>
          <Button tone="secondary" icon="upload" onClick={() => file.current?.click()}>
            {photo.practice ? 'Upload' : 'Choose another'}
          </Button>
        </div>
      ) : (
        <div className={styles.start}>
          <p>Use one clear photo of one adult, facing the camera, with the top of the body in view.</p>
          <Button icon="camera" disabled={busy} onClick={() => setCamera(true)}>
            Open the camera
          </Button>
          <Button tone="secondary" icon="upload" disabled={busy} onClick={() => file.current?.click()}>
            {busy ? 'One moment' : 'Upload a photo'}
          </Button>
          {practice && (
            <button type="button" className={styles.practice} disabled={busy} onClick={() => void take(practice)}>
              No photo at hand? Try it on our mannequin
            </button>
          )}
        </div>
      )}
    </>
  );
}
