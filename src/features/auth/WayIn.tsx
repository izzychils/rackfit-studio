'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { safePath, signInPath, withNext } from './way-back';

interface WayProps {
  children: (href: string) => ReactNode;
}

/**
 * Hands a link the way to the sign-in page and back to here. The router is
 * asked where "here" is. The browser's own address still says the page before
 * while a page is drawn for the first time.
 */
export function WayIn({ children }: WayProps) {
  return (
    <Suspense fallback={children('/sign-in')}>
      <FromHere>{children}</FromHere>
    </Suspense>
  );
}

function FromHere({ children }: WayProps) {
  const path = usePathname();
  const query = useSearchParams().toString().replaceAll('+', '%20');
  return children(signInPath(query ? `${path}?${query}` : path));
}

/** The same for a link from one sign-in page to another: where somebody was going stays on it. */
export function StillGoing({ to, children }: WayProps & { to: string }) {
  return (
    <Suspense fallback={children(to)}>
      <Going to={to}>{children}</Going>
    </Suspense>
  );
}

function Going({ to, children }: WayProps & { to: string }) {
  return children(withNext(to, safePath(useSearchParams().get('next'))));
}
