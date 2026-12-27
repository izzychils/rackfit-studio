import 'server-only';
import type { Account } from '@/domain/shop/contract/account';
import { ShopError } from '@/domain/shop/errors';
import { openSession, whoIs } from './accounts';
import { adoptCart } from './carts';
import { dropCart, setLogin } from './http';
import type { Shop } from './shop';

/** Opens a session, and brings along whatever the person had in their cart as a guest. */
export async function signIn(shop: Shop, userId: string): Promise<Account> {
  const token = await openSession(shop, userId);
  await adoptCart(shop, await dropCart(), userId);
  await setLogin(token);
  const account = await whoIs(shop, token);
  if (!account) throw new ShopError('INTERNAL');
  return account;
}
