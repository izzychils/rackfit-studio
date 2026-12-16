import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui';
import { toVariantId, type Selection } from '@/domain/catalog/catalog';
import type { PhotoStatus } from '@/domain/try-on/contract';
import { RoomTabs } from '@/features/fitting/RoomTabs';
import { ColorPicker } from '@/features/product/ColorPicker';
import { stillPath } from '@/features/studio/pieces';
import { useStudio } from '@/features/studio/store';
import { CameraCapture } from './CameraCapture';
import styles from './PhotoRoom.module.css';
import { preparePhoto } from './prepare';
import { ResultView } from './ResultView';
import { usePhotos, type Attempt } from './store';

export function PhotoRoom({ selection }: { selection: Selection }) {
  const { product, colorway } = selection;
  const variantId = toVariantId(product.id, colorway.id);
  const photo = usePhotos((s) => s.photo);
  const attempt = usePhotos((s) => s.attempts[variantId]);
  const status = usePhotos((s) => s.status);
  const loadStatus = usePhotos((s) => s.loadStatus);
  useEffect(() => void loadStatus(), [loadStatus]);

  return (
    <div className={styles.room}>
      <RoomTabs product={product} />
      <div className={styles.title}>
        <Image src={stillPath(product, colorway)} alt="" width={160} height={160} sizes="80px" />
        <div>
          <h1>{product.name}</h1>
          <p>{colorway.label}</p>
        </div>
        <ColorPicker product={selection.product} value={selection.colorway.id} onChange={useStudio.getState().selectColor} />
      </div>

      {status?.mode === 'off' ? (
        <NotConnected />
      ) : attempt?.phase === 'ready' && photo ? (
        <ResultView view={attempt.view} photo={photo} selection={selection} />
      ) : attempt && attempt.phase !== 'ready' && photo ? (
        <Progress attempt={attempt} variantId={variantId} photoUrl={photo.url} />
      ) : (
        <Capture variantId={variantId} status={status} selection={selection} />
      )}

      <PrivacyNote />
    </div>
  );
}

function NotConnected() {
  const enterRoom = useStudio((s) => s.enterRoom);
  return (
    <div className={styles.notice} role="status">
      <p>
        <strong>Photo try-on is not connected on this site yet.</strong> The avatar works without a photo and compares real
        measurements.
      </p>
      <Button icon="figure" onClick={() => enterRoom('avatar')}>
        Use the avatar
      </Button>
    </div>
  );
}

function Capture({ variantId, status, selection }: { variantId: string; status: PhotoStatus | null; selection: Selection }) {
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
      accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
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
          All of today’s photo try-ons have been used. The avatar still works.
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
          <Button disabled={!adult || !rights || none} onClick={() => void run(variantId)}>
            Send it and try on {selection.colorway.label}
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

function Progress({
  attempt,
  variantId,
  photoUrl,
}: {
  attempt: Exclude<Attempt, { phase: 'ready' }>;
  variantId: string;
  photoUrl: string;
}) {
  const { run, discard } = usePhotos((s) => s);
  const enterRoom = useStudio((s) => s.enterRoom);
  const failed = attempt.phase === 'failed';
  return (
    <div className={styles.progress}>
      <div className={styles.waiting} data-failed={failed}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photoUrl} alt="The photo you sent" />
        {!failed && <span className={styles.sweep} aria-hidden />}
      </div>
      {failed ? (
        <div role="alert" className={styles.message}>
          <h2>No result this time</h2>
          <p>{attempt.failure.message}</p>
          {attempt.failure.retryable && <Button onClick={() => void run(variantId)}>Try again</Button>}
          <Button tone="secondary" onClick={() => discard(variantId)}>
            Change the photo
          </Button>
        </div>
      ) : (
        <div className={styles.message}>
          <div role="status">
            <h2>{attempt.phase === 'sending' ? 'Sending your photo' : 'Making your preview'}</h2>
          </div>
          <p>
            <Elapsed since={attempt.startedAt} /> This can take a minute. You do not have to wait here: it keeps going while you
            look around.
          </p>
          <Button tone="secondary" icon="figure" onClick={() => enterRoom('avatar')}>
            Compare sizes meanwhile
          </Button>
        </div>
      )}
    </div>
  );
}

function Elapsed({ since }: { since: number }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.round((Date.now() - since) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [since]);
  return (
    <span className="numeric" aria-hidden>
      {seconds} {seconds === 1 ? 'second' : 'seconds'} so far.
    </span>
  );
}

function PrivacyNote() {
  const hasPhoto = usePhotos((s) => s.photo !== null || Object.keys(s.attempts).length > 0);
  const clear = usePhotos((s) => s.clear);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className={styles.privacy}>
      <p>
        Only the photo you choose is sent, and only to Clothsy AI, to make your try-on. RackFit does not store it. Clothsy may
        keep data under its own policy. <Link href="/privacy">How photos are handled</Link>
      </p>
      {hasPhoto && (
        <button
          type="button"
          onClick={() => {
            setMessage(null);
            clear().then(
              () => setMessage('Your photo and results are gone from RackFit.'),
              (error: Error) => setMessage(error.message),
            );
          }}
        >
          Remove my photo and results
        </button>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
