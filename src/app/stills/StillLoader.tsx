'use client';

import dynamic from 'next/dynamic';

const Still = dynamic(() => import('./Still'), { ssr: false });

export const StillLoader = ({ variantId }: { variantId: string }) => <Still variantId={variantId} />;
