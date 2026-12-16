import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'How photos are handled' };

export default function PrivacyPage() {
  return (
    <main className={styles.page}>
      <Link href="/">Back to the rack</Link>
      <h1>How photos are handled</h1>

      <h2>What is sent</h2>
      <p>
        Nothing is sent when you open the camera. The live picture stays on your device. If you take or upload a photo, tick both
        boxes and press send, that one photo goes to RackFit’s server and from there to Clothsy AI, which makes the try-on image.
      </p>

      <h2>What RackFit keeps</h2>
      <p>
        RackFit does not store your photo. The server removes hidden data such as location, passes the photo on, and forgets it.
        It keeps a small record of the try-on for up to 23 hours: which piece, when, whether it worked, and where Clothsy put the
        result. A cookie links that record to your browser and lasts one day.
      </p>

      <h2>What Clothsy keeps</h2>
      <p>
        Clothsy says uploaded images can be used, and finished images stay available, for 24 hours. It may keep data for longer
        under its own policy, which RackFit does not control. Read{' '}
        <a href="https://clothsyai.fabricvton.com/privacy" rel="noreferrer">
          Clothsy’s privacy policy
        </a>
        .
      </p>

      <h2>Removing it</h2>
      <p>
        “Remove my photo and results” deletes RackFit’s record straight away, so the result can no longer be opened here. It does
        not delete Clothsy’s copy, because Clothsy does not document a way to ask for that.
      </p>

      <h2>Body measurements</h2>
      <p>
        Measurements you type are used on your device to compare sizes. They are not sent anywhere and are gone when you close the
        page. A saved look stores only the piece, colour and size.
      </p>

      <h2>Who can use photo try-on</h2>
      <p>Adults only, with a photo of themselves or of an adult who agreed. Please do not upload photos of children.</p>
    </main>
  );
}
