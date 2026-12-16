import Image from 'next/image';
import Link from 'next/link';
import type { Look } from '@/content/outfits';
import styles from './LookCard.module.css';
import { lookStill } from './wear';

export function LookCard({ look, heading: Heading = 'h3' }: { look: Look; heading?: 'h2' | 'h3' }) {
  return (
    <article className={styles.card} style={{ background: look.tone }}>
      <Image src={lookStill(look)} alt="" width={720} height={1080} sizes="(min-width: 900px) 33vw, 50vw" />
      <div>
        <p>{look.mood}</p>
        <Heading className="display">
          <Link href={`/lookbook/${look.id}`}>{look.title}</Link>
        </Heading>
      </div>
    </article>
  );
}
