import type { ReactNode } from 'react';
import { ShopShell } from '@/features/admin/shop/shell/ShopShell';

export default function ShopAdminLayout({ children }: { children: ReactNode }) {
  return <ShopShell>{children}</ShopShell>;
}
