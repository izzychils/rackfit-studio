'use client';

import { useState } from 'react';
import { Skeleton } from '@/components/ui';
import { settings } from '../api';
import { Failed } from '../parts/Notice';
import { PageHead } from '../parts/PageHead';
import { useResource } from '../use-resource';
import { Password, Profile } from './Account';
import { Connections } from './Connections';
import styles from './Settings.module.css';
import { ShopRules } from './ShopRules';

export function Settings() {
  const { data, error, reload } = useResource('settings', settings.read);
  const [saved, setSaved] = useState(false);
  const changed = () => {
    setSaved(true);
    reload();
  };
  return (
    <>
      <PageHead title="Settings" lead="How the shop sells, and your own account on this dashboard." />
      {error && <Failed error={error} onRetry={reload} />}
      {!data && !error && <Skeleton height={260} />}
      <div className={styles.panels}>
        {data && <ShopRules key={JSON.stringify(data)} settings={data} saved={saved} onChange={changed} />}
        {data && <Connections connected={data.connected} />}
        <Profile />
        <Password />
      </div>
    </>
  );
}
