import type { Metadata } from 'next';
import { Team } from '@/features/admin/team/Team';

export const metadata: Metadata = { title: 'Team' };

export default function Page() {
  return <Team />;
}
