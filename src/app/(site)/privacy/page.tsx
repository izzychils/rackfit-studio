import type { Metadata } from 'next';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'How photos are handled' };

export default function PrivacyPage() {
  return (
    <article className={styles.page}>
      <h1 className="display">How photos are handled</h1>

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
        page. Saved pieces store only the piece, colour and size, in this browser.
      </p>

      <h2>Designing a tee</h2>
      <p>Pictures you add to a design are read in this browser tab. They are never uploaded.</p>

      <h2>Accounts</h2>
      <p>
        Sign-in is a demo. The name and email you type are kept in this browser until you sign out. The password is checked for
        length, then dropped: it is not stored and not sent. Please do not use a real one.
      </p>

      <h2>Who can use photo try-on</h2>
      <p>Adults only, with a photo of themselves or of an adult who agreed. Please do not upload photos of children.</p>
    </article>
  );
}
