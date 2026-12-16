import { useEffect, useState, type RefObject } from 'react';

/** True while an element is on screen, or near it. 3D stages pause when it is not. */
export function useInView(ref: RefObject<Element | null>, margin = '160px'): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? false), { rootMargin: margin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, margin]);
  return inView;
}
