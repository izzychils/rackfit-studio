/**
 * A stand-in for the RackFit API, for the browser tests and for trying the shop
 * on this computer. It follows the three API guides, plays Paystack, keeps
 * everything in memory and listens on this computer only. It is not part of the
 * site and never ships. Codes that would be emailed are printed here.
 *
 *   npm run api:stand-in
 */
import { createServer, type IncomingHttpHeaders } from 'node:http';
import { admin } from './admin/index.ts';
import { no, ok, refuse } from './replies.ts';
import { misfit } from './rules.ts';
import { accounts } from './shop/accounts.ts';
import { cart } from './shop/cart.ts';
import { designs } from './shop/designs.ts';
import { orders, payPage } from './shop/orders.ts';
import { products } from './shop/products.ts';
import { tryOns } from './shop/try-ons.ts';
import { state } from './state.ts';
import type { Ask } from './types.ts';

const PORT = Number(process.env['STAND_IN_PORT'] ?? 8766);
const HOST = `http://127.0.0.1:${PORT}`;
/** The addresses a change may come from, like PUBLIC_ORIGINS on the real one. */
const ORIGINS = ['http://localhost:3000', process.env['STAND_IN_SITE']];

const cookiesOf = (header = '') =>
  Object.fromEntries(
    header.split('; ').flatMap((c) => (c.includes('=') ? [[c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]] : [])),
  );

async function read(request: Request, headers: IncomingHttpHeaders, path: string, query: URLSearchParams): Promise<Ask> {
  const form = headers['content-type']?.startsWith('multipart/') ? await request.formData() : null;
  const body = form || request.method === 'GET' ? {} : ((await request.json().catch(() => ({}))) as Ask['body']);
  return {
    method: request.method,
    path,
    query,
    body,
    form,
    cookies: cookiesOf(headers.cookie),
    bearer: headers.authorization?.replace('Bearer ', '') ?? null,
  };
}

/** Things only a test needs: the code from an email, and a picture that went to Cloudinary. */
function forTests(path: string, query: URLSearchParams): Response {
  if (path === '/stand-in/code') return Response.json(state.shoppers.find((s) => s.email === query.get('email'))?.code ?? null);
  const file = state.files.get(path.slice('/stand-in/files/'.length));
  return file ? new Response(file, { headers: { 'content-type': 'image/png' } }) : no(404, 'Not Found');
}

async function answer(request: Request, headers: IncomingHttpHeaders): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  if (pathname.startsWith('/stand-in/')) return forTests(pathname, searchParams);
  if (pathname.startsWith('/pay/')) return payPage(pathname) ?? no(404, 'Not Found');
  if (!pathname.startsWith('/api/v1/')) return no(404, 'Not Found');
  const path = pathname.slice('/api/v1'.length);
  if (path === '/health') return ok('Service is healthy.', { ok: true, photo_try_on: 'simulated', cache: 'ok' });
  const ask = await read(request, headers, path.startsWith('/admin') ? path.slice('/admin'.length) : path, searchParams);
  const wrong = misfit(ask.method, path, ask.body);
  if (path.startsWith('/admin')) return wrong ?? admin(ask);
  if (ask.method !== 'GET' && !ORIGINS.includes(headers.origin))
    return refuse(403, 'FORBIDDEN', 'That request came from somewhere else and was blocked.');
  return (
    wrong ??
    products(ask) ??
    accounts(ask) ??
    cart(ask) ??
    orders(ask, HOST) ??
    (await designs(ask)) ??
    (await tryOns(ask)) ??
    no(404, 'Not Found')
  );
}

createServer((incoming, outgoing) => {
  const chunks: Buffer[] = [];
  incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
  incoming.on('end', () => {
    const { method = 'GET', url = '/', headers } = incoming;
    const request = new Request(`${HOST}${url}`, {
      method,
      headers: { ...(headers['content-type'] && { 'content-type': headers['content-type'] }) },
      ...(method !== 'GET' && method !== 'HEAD' && { body: Buffer.concat(chunks) }),
    });
    void answer(request, headers)
      .catch((error: unknown) => {
        console.error(error);
        return no(500, 'The stand-in broke.');
      })
      .then(async (response) => {
        const cookies = response.headers.getSetCookie();
        outgoing.writeHead(response.status, {
          ...Object.fromEntries(response.headers),
          ...(cookies.length > 0 && { 'set-cookie': cookies }),
        });
        outgoing.end(Buffer.from(await response.arrayBuffer()));
      });
  });
}).listen(PORT, '127.0.0.1', () => console.warn(`Stand-in API on ${HOST}`));
