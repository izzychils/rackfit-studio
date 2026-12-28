'use client';

import type { ReactNode } from 'react';
import { ButtonLink, EmptyState, type IconName } from '@/components/ui';
import { WayIn } from './WayIn';

interface SignInFirstProps {
  icon?: IconName;
  title: string;
  children: ReactNode;
  whole?: boolean;
}

/** What a page that belongs to an account shows to somebody without one. */
export function SignInFirst({ icon = 'user', title, children, whole = false }: SignInFirstProps) {
  return (
    <EmptyState
      icon={icon}
      title={title}
      whole={whole}
      action={<WayIn>{(href) => <ButtonLink href={href}>Sign in</ButtonLink>}</WayIn>}
    >
      {children}
    </EmptyState>
  );
}
