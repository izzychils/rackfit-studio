import type { Metadata } from 'next';
import { NewProduct } from '@/features/admin/shop/products/NewProduct';

export const metadata: Metadata = { title: 'New product' };

export default function NewProductPage() {
  return <NewProduct />;
}
