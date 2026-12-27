'use client';

import type { ReactNode } from 'react';
import { ButtonLink, EmptyState, type IconName } from '@/components/ui';
import { useMounted } from '@/hooks/use-mounted';
import { signInPath } from './way-back';

interface SignInFirstProps {
  icon?: IconName;
  title: string;
  children: ReactNode;
  whole?: boolean;
}

/** What a page that belongs to an account shows to somebody without one. */
export function SignInFirst({ icon = 'user', title, children, whole = false }: SignInFirstProps) {
  // The address with its filters is only known in the browser.
  const mounted = useMounted();
  return (
    <EmptyState
      icon={icon}
      title={title}
      whole={whole}
      action={<ButtonLink href={mounted ? signInPath() : '/sign-in'}>Sign in</ButtonLink>}
    >
      {children}
    </EmptyState>
  );
}
