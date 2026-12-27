'use client';

import { useState } from 'react';
import { Badge, Button, Skeleton } from '@/components/ui';
import type { AdminPolicy } from '@/domain/shop/contract';
import { formatKobo } from '@/domain/shop/money';
import { NIGERIAN_STATES } from '@/domain/shop/states';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import panel from '../../parts/Panel.module.css';
import { useResource } from '../../use-resource';
import { deliveryApi } from '../api';
import { ClosedDays } from './ClosedDays';
import styles from './Delivery.module.css';
import { PolicyForm } from './PolicyForm';

export function Delivery() {
  const { data, error, reload } = useResource('delivery', deliveryApi.read);
  const [adding, setAdding] = useState(false);
  const reached = new Set(data?.policies.filter((p) => p.active).flatMap((p) => p.states));
  const missing = NIGERIAN_STATES.filter((s) => !reached.has(s));
  return (
    <>
      <PageHead
        title="Delivery"
        lead="What delivery costs and how long it takes. New checkouts use a change at once. Orders that are placed keep what they were promised."
      >
        <Button icon="plus" onClick={() => setAdding(!adding)} aria-expanded={adding}>
          New option
        </Button>
      </PageHead>
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={320} />}
      {adding && (
        <div className={styles.open}>
          <PolicyForm
            onDone={() => {
              setAdding(false);
              reload();
            }}
          />
        </div>
      )}
      {data && missing.length > 0 && (
        <Notice tone="alert">
          <strong>Nobody can order to {missing.length} states:</strong> {missing.join(', ')}.
        </Notice>
      )}
      {data && (
        <ul className={styles.policies}>
          {data.policies.map((p) => (
            <Policy key={`${p.id}-${p.version}`} policy={p} onChange={reload} />
          ))}
        </ul>
      )}
      {data && <ClosedDays days={data.closed} onChange={reload} />}
    </>
  );
}

const daysText = ({ minDays, maxDays }: AdminPolicy) =>
  minDays === maxDays ? `${maxDays} working ${maxDays === 1 ? 'day' : 'days'}` : `${minDays} to ${maxDays} working days`;

const where = ({ states }: AdminPolicy) => (states.length > 6 ? `${states.length} states` : states.join(', '));

function Policy({ policy, onChange }: { policy: AdminPolicy; onChange: () => void }) {
  const [editing, setEditing] = useState(false);
  return (
    <li>
      <div className={styles.line}>
        <div>
          <strong>{policy.name}</strong> {!policy.active && <Badge>Off</Badge>}
          <p>{where(policy)}</p>
        </div>
        <p>
          <strong className="numeric">{formatKobo(policy.feeKobo)}</strong>
        </p>
        <p>
          {daysText(policy)}
          <span className={panel.quiet}>
            {policy.cutoffHour === 24 ? 'Ordered any time today' : `If ordered before ${policy.cutoffHour}:00`}
          </span>
        </p>
        <Button size="small" tone="secondary" onClick={() => setEditing(!editing)} aria-expanded={editing}>
          {editing ? 'Close' : 'Edit'}
          <span className="sr-only">
            {' '}
            {policy.name}, {where(policy)}
          </span>
        </Button>
      </div>
      {editing && <PolicyForm policy={policy} onDone={onChange} />}
    </li>
  );
}
