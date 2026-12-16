import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from '../Icon';
import styles from './IconButton.module.css';

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'aria-label'> & {
  icon: IconName;
  /** Required, because nothing else names an icon-only button. */
  label: string;
  filled?: boolean;
};

export function IconButton({ icon, label, filled = false, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button type={type} aria-label={label} title={label} className={cn(styles.button, className)} {...rest}>
      <Icon name={icon} filled={filled} />
    </button>
  );
}
