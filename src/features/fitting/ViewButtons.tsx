import { Button, Segments } from '@/components/ui';
import { useReportInset } from '@/features/studio/insets';
import { useTurntable, viewAt, type View } from '@/features/studio/turntable';
import styles from './AvatarRoom.module.css';

const VIEWS: readonly { value: View; label: string }[] = [
  { value: 'front', label: 'Front' },
  { value: 'side', label: 'Side' },
  { value: 'back', label: 'Back' },
];

export function ViewButtons({ small }: { small: boolean }) {
  // Counted as covered, so the avatar stands above them.
  const ref = useReportInset<HTMLDivElement>('views', () => 'bottom');
  const view = useTurntable((s) => viewAt(s.angle));
  const { show, setClose } = useTurntable.getState();
  const close = useTurntable((s) => s.close);
  return (
    <div ref={ref} className={styles.views}>
      {small && (
        <Button tone="secondary" size="small" icon={close ? 'figure' : 'search'} onClick={() => setClose(!close)}>
          {close ? 'Whole outfit' : 'Close up'}
        </Button>
      )}
      <Segments name="view" legend="Turn the avatar" options={VIEWS} value={view} onChange={show} />
    </div>
  );
}
