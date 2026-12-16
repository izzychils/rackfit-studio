import { notFound } from 'next/navigation';
import { StillLoader } from './StillLoader';

/**
 * Renders one product or look on a transparent page for tools/assets/stills.ts to
 * photograph. It uses the app's own materials, so a still always matches the
 * 3D piece. It does not exist unless the tool asks for it.
 */
export default async function StillsPage({ searchParams }: PageProps<'/stills'>) {
  if (process.env['RACKFIT_STILLS'] !== '1') notFound();
  const { variant, look } = await searchParams;
  if (typeof look === 'string') return <StillLoader lookId={look} />;
  return <StillLoader variantId={typeof variant === 'string' ? variant : ''} />;
}
