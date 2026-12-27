import Link from 'next/link';
import { products, settings } from '../api';
import { Notice } from '../parts/Notice';
import { useResource } from '../use-resource';

/** What still keeps the shop from selling. It says nothing once everything is in place. */
export function SetUp() {
  const shelf = useResource('shelf', () => products.list({ page: 1, page_size: 1 }));
  const shop = useResource('settings', settings.read);
  return (
    <>
      {shelf.data?.total === 0 && (
        <Notice>
          <strong>The shop has no products in the API yet.</strong> It shows its own list, and nothing can be bought.{' '}
          <Link href="/admin/products">Add them in one go</Link>, then set prices and stock.
        </Notice>
      )}
      {shop.data?.deliveryFee === null && (
        <Notice tone="alert">
          <strong>Checkout is closed.</strong> It opens once there is a delivery fee.{' '}
          <Link href="/admin/settings">Set one in Settings</Link>. Free delivery counts too.
        </Notice>
      )}
    </>
  );
}
