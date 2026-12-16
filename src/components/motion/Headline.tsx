'use client';

import { animate, createScope, splitText, stagger } from 'animejs';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

interface HeadlineProps {
  as?: 'h1' | 'h2';
  className?: string;
  children: ReactNode;
}

/** A headline whose words rise into place. Screen readers get the plain text. */
export function Headline({ as: Tag = 'h1', className, children }: HeadlineProps) {
  const root = useRef<HTMLHeadingElement>(null);
  const still = useReducedMotion();
  useLayoutEffect(() => {
    if (still || !root.current) return;
    const scope = createScope({ root }).add(() => {
      const split = splitText(root.current!, { words: { wrap: 'clip' } });
      // Each word is clipped to its line. Leave room for the tails of g and y.
      for (const word of split.words) if (word.parentElement) word.parentElement.style.overflowClipMargin = '0.22em';
      animate(split.words, { y: ['135%', '0%'], duration: 1100, delay: stagger(55, { start: 80 }), ease: 'out(5)' });
      return () => split.revert();
    });
    return () => void scope.revert();
  }, [still]);
  return (
    <Tag ref={root} className={cn('display', className)}>
      {children}
    </Tag>
  );
}
