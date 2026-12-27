import type { Metadata } from 'next';
import { Settings } from '@/features/admin/service/settings/Settings';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return <Settings />;
}
