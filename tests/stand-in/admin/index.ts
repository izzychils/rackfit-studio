import { no } from '../replies.ts';
import type { Ask } from '../types.ts';
import { people, whoIs } from './people.ts';
import { orders } from './orders.ts';
import { products } from './products.ts';
import { shop } from './shop.ts';
import { stock } from './stock.ts';

/** The endpoints the dashboard uses, as the admin guide describes them. */
export async function admin(ask: Ask): Promise<Response> {
  const me = whoIs(ask);
  const reply = people(ask, me);
  if (reply) return reply;
  if (!me) return no(401, 'Could not validate credentials.');
  return stock(ask) ?? (await products(ask)) ?? orders(ask) ?? shop(ask) ?? no(404, 'Not Found');
}
