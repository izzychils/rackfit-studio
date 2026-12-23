import { Accordion, ButtonLink } from '@/components/ui';
import { QUESTIONS } from '@/content/questions';
import styles from './Closing.module.css';

const FRONT = QUESTIONS.flatMap((g) => g.items).filter((q) => q.front);

/** The last doubts, answered beside the last invitation. */
export function Closing() {
  return (
    <div className={styles.closing}>
      <div className={styles.text}>
        <h2 className="display">
          Your size is <em>in there</em> somewhere
        </h2>
        <p>Pick a piece, set your measurements, and see.</p>
        <div className={styles.actions}>
          <ButtonLink href="/studio" size="large" trailing="arrow">
            Open the studio
          </ButtonLink>
          <ButtonLink href="/help" tone="secondary" size="large">
            All questions
          </ButtonLink>
        </div>
      </div>
      <Accordion name="front" items={FRONT} />
    </div>
  );
}
