import Link from 'next/link';
import { useState } from 'react';
import styles from './PhotoFlow.module.css';
import { usePhotos } from './store';

export function PrivacyNote() {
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
