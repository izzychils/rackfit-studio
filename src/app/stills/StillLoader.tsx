'use client';

import dynamic from 'next/dynamic';

const ProductStill = dynamic(() => import('./ProductStill'), { ssr: false });
const LookStill = dynamic(() => import('./LookStill'), { ssr: false });

export const StillLoader = ({ variantId, lookId }: { variantId?: string; lookId?: string }) =>
  lookId ? <LookStill lookId={lookId} /> : <ProductStill variantId={variantId ?? ''} />;
