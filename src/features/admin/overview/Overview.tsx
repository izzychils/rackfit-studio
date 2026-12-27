'use client';

import { PageHead } from '../parts/PageHead';
import { useAdmin } from '../session';
import { TryOnStats } from '../try-ons/TryOnStats';
import { SetUp } from './SetUp';
import { ShopToday } from './ShopToday';

export function Overview() {
  const name = useAdmin((s) => s.admin?.first_name);
  return (
    <>
      <PageHead
        title={name ? `Hello, ${name}` : 'Overview'}
        lead="What needs doing, what is running out, and how photo try-on is going."
      />
      <SetUp />
      <ShopToday />
      <TryOnStats />
    </>
  );
}
