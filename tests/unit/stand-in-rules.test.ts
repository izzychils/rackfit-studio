import { describe, expect, it } from 'vitest';
import { misfit } from '../stand-in/rules.ts';

const fieldsOf = async (reply: Response | null) =>
  reply && ((await reply.json()) as { data: { errors: { field: string }[] } }).data.errors.map((e) => e.field);

describe('the stand-in takes only what the real API takes', () => {
  const address = {};
  it.each([
    ['a field by another name', 'POST', '/orders', { address, customer_note: 'Ring twice' }, ['customer_note']],
    ['a refund without a reason', 'POST', '/admin/orders/1/refund', { amount: 1000 }, ['note']],
    ['a new amount under a wrong name', 'PATCH', '/cart/items/1', { count: 2 }, ['quantity', 'count']],
  ])('refuses %s', async (_, method, path, body, fields) => {
    const reply = misfit(method, path, body);
    expect(reply?.status).toBe(422);
    expect(await fieldsOf(reply)).toEqual(fields);
  });

  it.each([
    ['POST', '/orders', { address, note: 'Ring twice' }],
    ['POST', '/admin/orders/1/refund', { note: 'Torn', amount: 1000 }],
    ['PATCH', '/admin/products/halo-bomber', { price: {} }],
    ['POST', '/orders/1/pay', {}],
    ['GET', '/cart', {}],
  ])('lets %s %s through', (method, path, body) => {
    expect(misfit(method, path, body)).toBeNull();
  });
});
