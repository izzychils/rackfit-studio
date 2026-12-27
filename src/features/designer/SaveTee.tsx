import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge, Button, TextArea, TextField } from '@/components/ui';
import { DESCRIPTION_MAX, TITLE_MAX, type DesignStatus } from '@/domain/design/contract';
import { useAuth } from '@/features/auth/store';
import { signInPath } from '@/features/auth/way-back';
import { designApi } from '@/features/designs/api';
import { STATUS_WORD } from '@/features/designs/words';
import { ApiFailure, messageOf } from '@/lib/api';
import type { Side } from './artboard';
import { isEmpty, type Sheets } from './draft';
import { drawingFields, finish } from './finish';
import styles from './SaveTee.module.css';
import type { Artboard } from './use-artboard';

/** A design the API already has, as it was saved last. */
export interface SavedTee {
  id: string;
  status: DesignStatus;
  hiddenReason: string | null;
  title: string;
  description: string;
  colorId: string;
  sheets: Sheets;
}

interface SaveTeeProps {
  artboard: Artboard;
  colorId: string;
  still: string;
  title: string;
  description: string;
  onWords: (words: { title?: string; description?: string }) => void;
  saved: SavedTee | null;
  onSaved: (tee: SavedTee) => void;
}

const DONE: Record<DesignStatus, string> = {
  draft: 'Saved. Only you can see it.',
  published: 'It is in the lookbook for everybody to try on.',
  pending: 'Sent. The shop looks at new designs before they go in the lookbook.',
  hidden: 'Saved. It stays out of the lookbook.',
};

/** From drawing to something that is kept: a name, a promise about the artwork, and who may see it. */
export function SaveTee({ artboard, colorId, still, title, description, onWords, saved, onSaved }: SaveTeeProps) {
  const router = useRouter();
  const [mayUse, setMayUse] = useState(false);
  const [busy, setBusy] = useState<'save' | 'publish' | 'unpublish' | null>(null);
  const [nameless, setNameless] = useState(false);
  const [reply, setReply] = useState<{ ok: boolean; text: string } | null>(null);
  const shown = saved?.status === 'published' || saved?.status === 'pending';
  const hidden = saved?.status === 'hidden';

  /** Sends what changed, and nothing else. */
  const send = async (publish: boolean): Promise<SavedTee | string> => {
    const name = title.trim();
    const about = description.trim();
    const sheets = artboard.sheets();
    const redrawn = !saved || saved.colorId !== colorId || JSON.stringify(saved.sheets) !== JSON.stringify(sheets);
    const form = new FormData();
    if (saved?.title !== name) form.set('title', name);
    if ((saved?.description ?? '') !== about) form.set('description', about);
    if (saved?.colorId !== colorId) form.set('colour_id', colorId);
    if (redrawn || publish) {
      const finished = await finish(sheets);
      if (publish && finished.outside.length > 0)
        return `Something on the ${finished.outside.join(' and ')} is outside the dashed box. Move it inside first.`;
      const before = (['front', 'back'] as const).filter((side: Side) => saved && !isEmpty(saved.sheets[side]));
      if (redrawn)
        for (const [field, file, as] of await drawingFields({ sheets, finished, still, before })) form.set(field, file, as);
    }
    const kept = { title: name, description: about, colorId, sheets, hiddenReason: saved?.hiddenReason ?? null };
    if (!saved) {
      form.set('publish', String(publish));
      return { ...kept, ...(await designApi.create(form)) };
    }
    if ([...form.keys()].length > 0) await designApi.change(saved.id, form);
    const status = publish ? await designApi.publish(saved.id) : saved.status;
    return { ...kept, id: saved.id, status };
  };

  const run = async (what: 'save' | 'publish' | 'unpublish', work: () => Promise<SavedTee | string>) => {
    setBusy(what);
    setReply(null);
    try {
      const result = await work();
      if (typeof result === 'string') return setReply({ ok: false, text: result });
      onSaved(result);
      setReply({ ok: true, text: DONE[result.status] });
    } catch (error) {
      setReply({ ok: false, text: error instanceof ApiFailure || !(error instanceof Error) ? messageOf(error) : error.message });
    } finally {
      setBusy(null);
    }
  };

  const save = async (publish: boolean) => {
    const missing = title.trim() === '';
    setNameless(missing);
    if (missing) return;
    await useAuth.getState().load();
    // The drawing and its name are kept in this browser, so both are here on the way back.
    if (!useAuth.getState().account) return router.push(signInPath());
    await run(publish ? 'publish' : 'save', () => send(publish));
  };

  const closed = busy !== null || !artboard.ready || artboard.empty;
  return (
    <section className={styles.save} aria-labelledby="save-title">
      <div className={styles.head}>
        <h2 id="save-title">Keep it, or show it</h2>
        {saved && <Badge tone={saved.status === 'published' ? 'good' : 'plain'}>{STATUS_WORD[saved.status]}</Badge>}
      </div>
      {hidden && (
        <p className={styles.reply} data-ok={false}>
          The shop took this design down{saved.hiddenReason ? `: ${saved.hiddenReason}` : '.'} It cannot go back in the lookbook.
        </p>
      )}
      <TextField
        label="Name of the design"
        value={title}
        maxLength={TITLE_MAX}
        onChange={(e) => onWords({ title: e.currentTarget.value })}
        error={nameless && title.trim() === '' ? 'Give it a name first' : undefined}
      />
      <TextArea
        label="About it (optional)"
        rows={2}
        maxLength={DESCRIPTION_MAX}
        value={description}
        onChange={(e) => onWords({ description: e.currentTarget.value })}
      />
      <Button
        size="large"
        tone={shown ? 'primary' : 'secondary'}
        block
        icon="bookmark"
        disabled={closed}
        onClick={() => void save(false)}
      >
        {busy === 'save' ? 'Saving…' : shown ? 'Save the changes' : 'Save it for me only'}
      </Button>
      {!shown && !hidden && (
        <div className={styles.publish}>
          <label className={styles.check}>
            <input type="checkbox" checked={mayUse} onChange={(e) => setMayUse(e.currentTarget.checked)} />
            <span>I made this artwork, or I am allowed to use it.</span>
          </label>
          <Button size="large" block icon="spark" disabled={closed || !mayUse} onClick={() => void save(true)}>
            {busy === 'publish' ? 'Publishing…' : 'Publish it in the lookbook'}
          </Button>
          <p className={styles.quiet}>Everybody can then see it with your designer name, and try it on.</p>
        </div>
      )}
      {shown && (
        <Button
          tone="ghost"
          block
          disabled={busy !== null}
          onClick={() => void run('unpublish', async () => ({ ...saved, status: await designApi.unpublish(saved.id) }))}
        >
          {busy === 'unpublish' ? 'Taking it out…' : 'Take it out of the lookbook'}
        </Button>
      )}
      <p role="status" className={styles.reply} data-ok={reply?.ok ?? true}>
        {reply?.text}
      </p>
      {saved && (
        <p className={styles.quiet}>
          {saved.status === 'published' && (
            <>
              <Link href={`/lookbook/community/${saved.id}`}>See it in the lookbook</Link>
              {' or '}
            </>
          )}
          <Link href="/my-designs">open all your designs</Link>
        </p>
      )}
    </section>
  );
}
