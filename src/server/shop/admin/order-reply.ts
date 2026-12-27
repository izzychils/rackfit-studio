import 'server-only';
import { ShopError } from '@/domain/shop/errors';
import { reply, type Staff } from '../http';
import { readOrder } from '../orders';
import { maskOrder } from '../privacy';
import type { Shop } from '../shop';

/** One order as staff see it. The buyer's private address stays with the buyer. */
export async function orderReply(shop: Shop, { account }: Staff, id: string, message?: string): Promise<Response> {
  const order = await readOrder(shop, { id }, true);
  if (!order) throw new ShopError('NOT_FOUND');
  const shown = { ...order, token: null };
  return reply(account.demo ? maskOrder(shown) : shown, message);
}
