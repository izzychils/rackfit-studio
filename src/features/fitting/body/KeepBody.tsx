import Link from 'next/link';
import { Button } from '@/components/ui';
import type { AvatarProfile } from '@/domain/avatar/profile';
import type { Unit } from '@/domain/measurements';
import { useAccount } from '@/features/auth/store';
import { signInPath } from '@/features/auth/way-back';
import { isKept, useKeptBody } from '@/features/studio/kept-body';
import { useStudio } from '@/features/studio/store';
import styles from './BodyCard.module.css';

/** Saving the numbers to an account is always a choice somebody makes. */
export function KeepBody({ profile, unit }: { profile: AvatarProfile; unit: Unit }) {
  const account = useAccount();
  const { kept, busy, problem, save } = useKeptBody();
  if (!account)
    return (
      <p className={styles.note}>
        Your numbers stay in this browser. <Link href={account === null ? signInPath() : '/sign-in'}>Sign in</Link> if you want to
        save them to an account. They are never put in a link.
      </p>
    );
  const same = isKept(kept, profile, unit);
  return (
    <div className={styles.keep}>
      <div>
        <Button
          size="small"
          tone="secondary"
          icon={same ? 'check' : 'bookmark'}
          disabled={busy || same}
          onClick={() => void save(profile, unit)}
        >
          {busy ? 'Saving…' : same ? 'Saved to your account' : 'Save to my account'}
        </Button>
        {kept && !same && (
          <Button size="small" tone="ghost" onClick={() => useStudio.getState().wearBody({ ...profile, ...kept.profile })}>
            Use my saved numbers
          </Button>
        )}
      </div>
      <p className={styles.note} role="status">
        {problem ??
          'Your numbers stay in this browser until you save them. Your account keeps chest, waist, hip and shoulder. You can delete them on your account page.'}
      </p>
    </div>
  );
}
