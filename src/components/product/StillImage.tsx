'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Icon } from '@/components/ui';
import { cn } from '@/lib/cn';
import styles from './StillImage.module.css';

interface StillImageProps {
  src: string;
  alt: string;
  /** Pixels along each side. Every picture of a piece is square. */
  size: number;
  sizes?: string;
  /** Loads it straight away, for what is on screen first. */
  eager?: boolean;
  className?: string | undefined;
}

type State = 'loading' | 'here' | 'plain' | 'gone';

/**
 * A picture of a piece. Until it is there its place is marked, so a slow
 * connection never looks like an empty card. If the small version cannot be
 * made, the full one is tried once.
 */
export function StillImage({ src, alt, size, sizes, eager = false, className }: StillImageProps) {
  // Another picture starts from the beginning.
  const [{ of, state }, setSeen] = useState<{ of: string; state: State }>({ of: src, state: 'loading' });
  const now = of === src ? state : 'loading';
  const set = (next: State) => setSeen({ of: src, state: next });
  if (now === 'gone')
    return (
      <span className={cn(styles.gone, className)} {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })}>
        <Icon name="rack" size={48} />
      </span>
    );
  return (
    <Image
      key={now === 'plain' ? 'plain' : 'small'}
      // It can be there before the page is awake to hear about it.
      ref={(image) => {
        if (image?.complete && image.naturalWidth > 0 && now === 'loading') set('here');
      }}
      src={src}
      alt={alt}
      width={size}
      height={size}
      {...(sizes && { sizes })}
      loading={eager ? 'eager' : 'lazy'}
      unoptimized={now === 'plain'}
      className={cn(now !== 'here' && styles.waiting, className)}
      onLoad={() => now === 'loading' && set('here')}
      onError={() => set(now === 'plain' ? 'gone' : 'plain')}
    />
  );
}
