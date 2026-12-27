import type { Metadata } from 'next';
import { KEEP_DAYS } from '@/domain/shop/keep';
import styles from './page.module.css';

export const metadata: Metadata = { title: 'Your photos and details' };

export default function PrivacyPage() {
  return (
    <article className={styles.page}>
      <h1 className="display">Your photos and details</h1>

      <h2>Your photo: what is sent</h2>
      <p>
        Nothing is sent when you open the camera, or when your outfit is laid over your photo. Both happen on your device. Only if
        you ask for the AI picture, tick both boxes and press send does that one photo go to RackFit’s server, and from there to
        Clothsy AI, which makes the try-on image.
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
        The measurements and the outfit you set are kept in this browser, so they are there when you come back. If you sign in,
        they are kept with your account too. They are used to compare sizes and for nothing else. Saved pieces stay in this
        browser.
      </p>

      <h2>Designing a tee</h2>
      <p>
        Pictures you add stay in this browser tab while you draw. When you put the tee in your cart, the finished artwork is sent
        to RackFit so it can be printed. Hidden data in it is removed, and only you and the people who run the shop can open it. A
        design nobody ordered is deleted after {KEEP_DAYS} days.
      </p>

      <h2>Accounts</h2>
      <p>
        An account keeps your name, email, phone, address, outfit and orders. Your password is stored scrambled, so nobody here
        can read it. A cookie keeps you signed in for 30 days. You can delete the account yourself on the account page.
      </p>

      <h2>Buying</h2>
      <p>
        An order keeps your name, phone, email and delivery address, so it can reach you. You pay on Paystack’s own page: they get
        your email and the amount, and RackFit never sees your card. If an order is never paid, your details are removed from it
        after {KEEP_DAYS} days. A guest’s cart is forgotten after {KEEP_DAYS} days too.
      </p>

      <h2>Who can use photo try-on</h2>
      <p>Adults only, with a photo of themselves or of an adult who agreed. Please do not upload photos of children.</p>
    </article>
  );
}
