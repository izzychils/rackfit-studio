'use client';

import { animate, createScope, stagger } from 'animejs';
import { useEffect, useRef, type HTMLAttributes } from 'react';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface RevealProps extends HTMLAttributes<HTMLDivElement> {
  /** Selector for pieces that arrive one after another. Default: the whole block. */
  each?: string;
}

/**
 * Brings a block in as it scrolls into view. The page is complete without it:
 * content is only hidden once the script is running and the block is still
 * below the fold.
 */
export function Reveal({ each, children, ...rest }: RevealProps) {
  const root = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const element = root.current;
    if (!element || still || element.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    const targets = each ? [...element.querySelectorAll<HTMLElement>(each)] : [element];
    for (const t of targets) t.style.opacity = '0';
    const scope = createScope({ root });
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        scope.add(() => {
          animate(targets, {
            opacity: [0, 1],
            translateY: [34, 0],
            duration: 900,
            delay: stagger(80),
            ease: 'out(4)',
          });
        });
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      scope.revert();
      for (const t of targets) t.style.opacity = '';
    };
  }, [each, still]);
  return (
    <div ref={root} {...rest}>
      {children}
    </div>
  );
}
