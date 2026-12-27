import type { Metadata } from 'next';
import { ShopSettingsPage } from '@/features/admin/shop/settings/ShopSettings';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return <ShopSettingsPage />;
}
