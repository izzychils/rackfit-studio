import { Suspense } from 'react';
import { Studio } from '@/features/studio/Studio';

export default function Page() {
  return (
    <Suspense>
      <Studio />
    </Suspense>
  );
}
