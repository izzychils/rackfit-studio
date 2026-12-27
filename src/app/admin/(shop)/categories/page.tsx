import type { Metadata } from 'next';
import { Categories } from '@/features/admin/shop/categories/Categories';

export const metadata: Metadata = { title: 'Categories' };

export default function CategoriesPage() {
  return <Categories />;
}
