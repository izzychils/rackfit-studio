import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from '../Icon';
import styles from './Button.module.css';

export type ButtonTone = 'primary' | 'secondary' | 'accent' | 'ghost';
export type ButtonSize = 'small' | 'medium' | 'large';

interface Look {
  tone?: ButtonTone;
  size?: ButtonSize;
  icon?: IconName;
  /** Shown after the label, e.g. an arrow. */
  trailing?: IconName;
  block?: boolean;
  children: ReactNode;
}

const classFor = ({ tone = 'primary', size = 'medium', block }: Omit<Look, 'children'>, extra?: string) =>
  cn(styles.button, styles[tone], styles[size], block && styles.block, extra);

function Content({ icon, trailing, size, children }: Look) {
  const px = size === 'small' ? 16 : 19;
  return (
    <>
      {icon && <Icon name={icon} size={px} />}
      <span>{children}</span>
      {trailing && (
        <span className={styles.trailing}>
          <Icon name={trailing} size={px} />
        </span>
      )}
    </>
  );
}

export function Button({
  tone,
  size,
  icon,
  trailing,
  block,
  className,
  children,
  type = 'button',
  ...rest
}: Look & ButtonHTMLAttributes<HTMLButtonElement>) {
  const look = {
    ...(tone && { tone }),
    ...(size && { size }),
    ...(icon && { icon }),
    ...(trailing && { trailing }),
    ...(block && { block }),
  };
  return (
    <button type={type} className={classFor(look, className)} {...rest}>
      <Content {...look}>{children}</Content>
    </button>
  );
}

/** A link that looks like a button. Use it whenever pressing goes somewhere. */
export function ButtonLink({
  tone,
  size,
  icon,
  trailing,
  block,
  className,
  children,
  ...rest
}: Look & Omit<ComponentProps<typeof Link>, 'children'>) {
  const look = {
    ...(tone && { tone }),
    ...(size && { size }),
    ...(icon && { icon }),
    ...(trailing && { trailing }),
    ...(block && { block }),
  };
  return (
    <Link className={classFor(look, className)} {...rest}>
      <Content {...look}>{children}</Content>
    </Link>
  );
}
