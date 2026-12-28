import { useCart } from './store';

/** On the sign-in pages: what is in the basket is not lost by leaving the cart. */
export function ComesWithYou() {
  const { cart, guest } = useCart();
  const count = guest ? (cart?.count ?? 0) : 0;
  if (count === 0) return null;
  return (
    <span role="status"> {count === 1 ? 'The piece in your cart comes' : `The ${count} pieces in your cart come`} with you.</span>
  );
}
