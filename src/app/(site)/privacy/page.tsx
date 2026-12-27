import type { Metadata } from 'next';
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
        result. That record belongs to your account, so nobody else can open the result here.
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
        The measurements you set stay in this browser, so they are there when you come back. They go to your account only when you
        press “Save to my account” in the fitting room, and you can delete them there again. They are used to compare sizes and
        for nothing else. The people who run the shop cannot see them.
      </p>

      <h2>Saved pieces and outfits</h2>
      <p>
        The outfit you are putting together stays in this browser. Pieces you save for later stay here too, until you sign in.
        Then they move to your account.
      </p>

      <h2>Designing a tee</h2>
      <p>
        Pictures you add stay in this browser tab while you draw. When you save the tee, the artwork and a picture of it go to
        RackFit, which keeps its pictures with Cloudinary. A draft is only for you. A tee you publish can be seen, tried on and
        reported by anybody, and shows the name you chose, or your first name. You can take it out of the lookbook or delete it on
        your designs page.
      </p>

      <h2>Accounts</h2>
      <p>
        An account keeps your name, email, phone, delivery address, cart, saved pieces, designs and orders. Cookies keep you
        signed in until a week after your last visit. We email you codes to confirm it is you, and news about your orders. You can
        change your details on the account page. There is no button to delete an account yet.
      </p>

      <h2>Buying</h2>
      <p>
        An order keeps your name, phone, email and delivery address, so it can reach you. You pay on Paystack’s own page: they get
        your email and the amount, and RackFit never sees your card.
      </p>

      <h2>Who can use photo try-on</h2>
      <p>Adults only, with a photo of themselves or of an adult who agreed. Please do not upload photos of children.</p>
    </article>
  );
}
