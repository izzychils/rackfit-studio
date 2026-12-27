import Link from 'next/link';
import { useState } from 'react';
import styles from './PhotoFlow.module.css';
import { usePhotos } from './store';

/** `sends` is true when this page offers to send the photo to Clothsy at all. */
export function PrivacyNote({ sends }: { sends: boolean }) {
  const hasPhoto = usePhotos((s) => s.photo !== null || Object.keys(s.attempts).length > 0);
  const clear = usePhotos((s) => s.clear);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className={styles.privacy}>
      <p>
        {sends
          ? 'Your photo stays on this device until you press send. Then it goes only to Clothsy AI, to make your try-on. RackFit does not store it. Clothsy can use it for 24 hours, so other pieces can go on the same photo, and may keep data under its own policy. '
          : 'Your photo stays on this device. RackFit does not send it or store it. '}
        <Link href="/privacy">How photos are handled</Link>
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
