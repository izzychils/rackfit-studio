'use client';

import { animate, createScope, stagger } from 'animejs';
import { useEffect, useRef, type HTMLAttributes } from 'react';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/** How far below its place a block starts, in pixels. */
const RISE = 40;

interface RevealProps extends HTMLAttributes<HTMLDivElement> {
  /** Selector for pieces that arrive one after another. Default: the whole block. */
  each?: string;
}

/**
 * Lifts a block into place as it scrolls into view. Nothing is ever hidden, so
 * a fast scroll, a printout or a broken script still shows the whole page.
 */
export function Reveal({ each, children, ...rest }: RevealProps) {
  const root = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const element = root.current;
    if (!element || still || element.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    const targets = each ? [...element.querySelectorAll<HTMLElement>(each)] : [element];
    for (const t of targets) t.style.transform = `translateY(${RISE}px)`;
    const scope = createScope({ root });
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        scope.add(() => {
          animate(targets, {
            translateY: [RISE, 0],
            duration: 800,
            delay: stagger(70),
            ease: 'out(4)',
          });
        });
      },
      { rootMargin: '0px 0px -4% 0px' },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      scope.revert();
      for (const t of targets) t.style.transform = '';
    };
  }, [each, still]);
  return (
    <div ref={root} {...rest}>
      {children}
    </div>
  );
}
