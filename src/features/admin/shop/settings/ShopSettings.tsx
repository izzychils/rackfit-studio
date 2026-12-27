'use client';

import { useState } from 'react';
import { Button, Skeleton, Switch, TextField } from '@/components/ui';
import type { ShopSettings } from '@/domain/shop/contract';
import { ApiFailure } from '@/lib/api';
import { Failed, Notice } from '../../parts/Notice';
import { PageHead } from '../../parts/PageHead';
import { Panel } from '../../parts/Panel';
import panel from '../../parts/Panel.module.css';
import { useAction, useResource } from '../../use-resource';
import { settingsApi } from '../api';
import { Discounts } from './Discounts';

export function ShopSettingsPage() {
  const { data, error, reload } = useResource('settings', settingsApi.read);
  return (
    <>
      <PageHead title="Settings" lead="How the shop signs its receipts, the tax it charges, and discount codes." />
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={320} />}
      {data && <StoreForm settings={data} />}
      {data && <Discounts />}
    </>
  );
}

function StoreForm({ settings }: { settings: ShopSettings }) {
  const { busy, error, run, fieldError } = useAction();
  const [form, setForm] = useState({ ...settings, tax: String(settings.taxBasisPoints / 100) });
  const [saved, setSaved] = useState(false);
  const set = (change: Partial<typeof form>) => {
    setSaved(false);
    setForm((f) => ({ ...f, ...change }));
  };
  const save = () =>
    void run(async () => {
      const { tax, ...rest } = form;
      const percent = Number(tax);
      if (tax.trim() === '' || !Number.isFinite(percent))
        throw new ApiFailure(422, 'Check the tax.', {
          errors: [{ field: 'taxBasisPoints', message: 'Write a number, like 7.5.' }],
        });
      await settingsApi.save({ ...rest, taxBasisPoints: Math.round(percent * 100) });
      setSaved(true);
    });
  return (
    <Panel title="The shop">
      <form
        className={panel.stack}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className={panel.columns}>
          <TextField
            label="Name"
            value={form.name}
            onChange={(e) => set({ name: e.currentTarget.value })}
            error={fieldError('name')}
          />
          <TextField
            label="Email for buyers"
            type="email"
            value={form.supportEmail}
            onChange={(e) => set({ supportEmail: e.currentTarget.value })}
            hint="Shown on every order."
            error={fieldError('supportEmail')}
          />
          <TextField
            label="Phone for buyers"
            type="tel"
            value={form.supportPhone}
            onChange={(e) => set({ supportPhone: e.currentTarget.value })}
            hint="Leave it empty to show none."
            error={fieldError('supportPhone')}
          />
          <TextField
            label="VAT, in percent"
            inputMode="decimal"
            value={form.tax}
            onChange={(e) => set({ tax: e.currentTarget.value })}
            error={fieldError('taxBasisPoints')}
          />
        </div>
        <Switch checked={form.taxIncluded} onChange={(taxIncluded) => set({ taxIncluded })}>
          Prices already include VAT
        </Switch>
        {error && error.fields.length === 0 && <Failed error={error} />}
        {saved && <Notice tone="good">Saved. New checkouts use it, and placed orders stay as they are.</Notice>}
        <div className={panel.row}>
          <Button type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
