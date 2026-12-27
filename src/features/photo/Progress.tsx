import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui';
import styles from './PhotoFlow.module.css';
import { usePhotos, type Attempt } from './store';

/** Sending, waiting, and what to do when it did not work. */
export function Progress({
  attempt,
  variantId,
  photoUrl,
  onAvatar,
}: {
  attempt: Exclude<Attempt, { phase: 'ready' }>;
  variantId: string;
  photoUrl: string;
  onAvatar: (() => void) | undefined;
}) {
  const { run, discard } = usePhotos((s) => s);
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
          {attempt.failure.retryable && <RetryButton at={attempt.retryAt} onRetry={() => void run(variantId)} />}
          {attempt.failure.code === 'SESSION_REQUIRED' && <ButtonLink href="/sign-in">Sign in</ButtonLink>}
          {!attempt.failure.retryable && onAvatar && (
            <Button icon="figure" onClick={onAvatar}>
              Use the avatar
            </Button>
          )}
          <Button tone="secondary" onClick={() => discard(variantId)}>
            Back to the approximate preview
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
          {onAvatar && (
            <Button tone="secondary" icon="figure" onClick={onAvatar}>
              Compare sizes meanwhile
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

const secondsUntil = (at: number | null) => (at === null ? 0 : Math.max(0, Math.ceil((at - Date.now()) / 1000)));

/** Counts down first when the server asked for a pause. */
function RetryButton({ at, onRetry }: { at: number | null; onRetry: () => void }) {
  const [wait, setWait] = useState(() => secondsUntil(at));
  useEffect(() => {
    if (at === null) return;
    const timer = setInterval(() => setWait(secondsUntil(at)), 500);
    return () => clearInterval(timer);
  }, [at]);
  return (
    <Button disabled={wait > 0} onClick={onRetry}>
      {wait > 0 ? `Try again in ${wait} s` : 'Try again'}
    </Button>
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
