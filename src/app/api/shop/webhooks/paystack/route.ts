import { createHash } from 'node:crypto';
import { getContainer } from '@/server/container';
import { getShop } from '@/server/shop/open';
import { hearFromPaystack } from '@/server/shop/settle';

const MAX_BYTES = 100_000;

/** Messages from Paystack. Signed with our key, over the exact bytes that arrived. */
export async function POST(request: Request): Promise<Response> {
  const body = new Uint8Array(await request.arrayBuffer());
  const shop = await getShop();
  if (body.byteLength > MAX_BYTES || !shop.payments?.signed(body, request.headers.get('x-paystack-signature')))
    return new Response(null, { status: 401 });
  try {
    await hearFromPaystack(shop, body, createHash('sha256').update(body).digest('hex'));
    return new Response(null, { status: 200 });
  } catch (error) {
    getContainer().log.error('payment message failed', { name: (error as Error).name, reason: (error as Error).message });
    // Anything but a success makes Paystack send it again later.
    return new Response(null, { status: 500 });
  }
}
