import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { wardrobe } from '@/content';
import { TEE } from '@/features/designer/artboard';
import { stillPath } from '@/features/studio/pieces';
import styles from './Community.module.css';

interface DesignCardProps {
  design: { title: string; preview: string | null; colorId: string };
  /** Pressing anywhere on the card goes here. */
  href: string;
  heading?: 'h2' | 'h3';
  /** Under the name. */
  children: ReactNode;
}

/** A drawn tee. Without a picture of its own it shows the plain one it was drawn on. */
export function DesignCard({ design: { title, preview, colorId }, href, heading: Heading = 'h3', children }: DesignCardProps) {
  const { product, colorway } = wardrobe.resolve({ productId: TEE, colorId })!;
  return (
    <article className={styles.card}>
      <Image
        src={preview ?? stillPath(product, colorway)}
        alt=""
        width={560}
        height={560}
        sizes="(min-width: 900px) 25vw, 50vw"
      />
      <div>
        <Heading>
          <Link href={href}>{title}</Link>
        </Heading>
        {children}
      </div>
    </article>
  );
}
