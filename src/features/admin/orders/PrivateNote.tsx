import { useState } from 'react';
import { Button, TextArea } from '@/components/ui';
import { orders, type AdminOrder } from '../api';
import { Failed } from '../parts/Notice';
import { Panel } from '../parts/Panel';
import { useAction } from '../use-resource';

/** For the people who pack. The customer never sees it. */
export function PrivateNote({ order, onChange }: { order: AdminOrder; onChange: () => void }) {
  const [text, setText] = useState(order.adminNote);
  const { busy, error, run } = useAction();
  const save = () => void run(() => orders.change(order.id, { admin_note: text.trim() })).then((done) => done && onChange());
  return (
    <Panel title="Private note">
      <TextArea
        label="Only the team sees this"
        placeholder="For example a tracking number"
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
      />
      {error && <Failed error={error} />}
      <div>
        <Button tone="secondary" size="small" disabled={busy || text.trim() === order.adminNote} onClick={save}>
          {busy ? 'Saving…' : 'Save the note'}
        </Button>
      </div>
    </Panel>
  );
}
