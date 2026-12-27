import type { Metadata } from 'next';
import { ProductList } from '@/features/admin/shop/products/ProductList';

export const metadata: Metadata = { title: 'Products' };

export default function ProductListPage() {
  return <ProductList />;
}
