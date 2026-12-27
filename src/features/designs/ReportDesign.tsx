import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, Dialog, TextArea } from '@/components/ui';
import { REPORT_REASONS, type ReportReason } from '@/domain/design/contract';
import { useAccount } from '@/features/auth/store';
import { signInPath } from '@/features/auth/way-back';
import { messageOf } from '@/lib/api';
import { lookbookApi } from './api';
import styles from './Community.module.css';

const FORM = 'report-design';

/** Every design has this, so the shop hears about the ones that should not be there. */
export function ReportDesign({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const account = useAccount();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState('');

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const words = String(form.get('note') ?? '').trim();
    setBusy(true);
    setProblem('');
    try {
      await lookbookApi.report(id, { reason: form.get('reason') as ReportReason, ...(words && { note: words }) });
      setOpen(false);
      setNote('Thank you. The shop will look at it.');
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button tone="ghost" size="small" icon="alert" onClick={() => (account ? setOpen(true) : router.push(signInPath()))}>
        Report this design
      </Button>
      <p role="status" className={styles.note}>
        {note}
      </p>
      {open && (
        <Dialog
          title={`What is wrong with “${title}”?`}
          onClose={() => setOpen(false)}
          actions={
            <>
              <Button type="submit" form={FORM} disabled={busy}>
                {busy ? 'Sending…' : 'Send the report'}
              </Button>
              <Button tone="secondary" onClick={() => setOpen(false)}>
                Never mind
              </Button>
            </>
          }
        >
          <form id={FORM} className={styles.report} onSubmit={(e) => void send(e)}>
            <fieldset>
              <legend className="sr-only">Reason</legend>
              {REPORT_REASONS.map((r, i) => (
                <label key={r.id}>
                  <input type="radio" name="reason" value={r.id} defaultChecked={i === 0} />
                  {r.label}
                </label>
              ))}
            </fieldset>
            <TextArea label="Anything to add? (optional)" name="note" rows={2} maxLength={500} />
            {problem && <p role="alert">{problem}</p>}
          </form>
        </Dialog>
      )}
    </>
  );
}
