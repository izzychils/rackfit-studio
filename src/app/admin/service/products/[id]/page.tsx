import type { Metadata } from 'next';
import { EditProduct } from '@/features/admin/service/products/EditProduct';

export const metadata: Metadata = { title: 'Edit product' };

export default async function EditProductPage({ params }: PageProps<'/admin/service/products/[id]'>) {
  const { id } = await params;
  return <EditProduct key={id} id={decodeURIComponent(id)} />;
}
