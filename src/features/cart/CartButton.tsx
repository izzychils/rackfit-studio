'use client';

import Link from 'next/link';
import { Icon } from '@/components/ui';
import styles from './CartButton.module.css';
import { useCart } from './store';

/** The way to the cart, with how much is in it. */
export function CartButton() {
  const { cart } = useCart();
  const count = cart?.count ?? 0;
  return (
    <Link href="/cart" className={styles.cart} aria-label={`Cart, ${count} ${count === 1 ? 'piece' : 'pieces'}`}>
      <Icon name="cart" size={19} />
      {count > 0 && <span aria-hidden>{count}</span>}
    </Link>
  );
}
