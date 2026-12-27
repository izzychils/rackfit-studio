/**
 * A stand-in for the RackFit API, for tests and for trying the dashboard on
 * this computer. It follows the two API guides, also stands in for Paystack, keeps everything in memory and
 * listens on this computer only. It is not part of the site and never ships.
 *
 *   npm run api:stand-in
 */
import { createServer } from 'node:http';
import { admin } from './admin.ts';
import { paystack } from './paystack.ts';
import { no } from './replies.ts';
import { shop } from './shop.ts';
import { freshState, type State } from './state.ts';

const PORT = Number(process.env['STAND_IN_PORT'] ?? 8765);
let state = freshState();

async function answer(request: Request): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  // For tests: start over, then set anything about the state.
  if (pathname === '/stand-in/reset') {
    state = { ...freshState(), ...((await request.json()) as Partial<State>) };
    return new Response(null, { status: 204 });
  }
  if (pathname === '/stand-in/set') {
    Object.assign(state, await request.json());
    return new Response(null, { status: 204 });
  }
  if (pathname.startsWith('/paystack/'))
    return (await paystack(request, pathname.slice(9), searchParams)) ?? no(404, 'Not found.');
  const path = pathname.replace(/^\/api\/v1/, '');
  const reply = path.startsWith('/admin')
    ? await admin(state, request, path.slice(6), searchParams)
    : await shop(state, request, path);
  return reply ?? no(404, 'Not found.');
}

createServer((incoming, outgoing) => {
  const chunks: Buffer[] = [];
  incoming.on('data', (chunk: Buffer) => chunks.push(chunk));
  incoming.on('end', () => {
    const { method = 'GET', url = '/', headers } = incoming;
    const request = new Request(`http://127.0.0.1:${PORT}${url}`, {
      method,
      headers: Object.entries(headers).map(([k, v]) => [k, String(v)] as [string, string]),
      ...(method !== 'GET' && method !== 'HEAD' && { body: Buffer.concat(chunks) }),
    });
    void answer(request)
      .catch((error: unknown) => {
        console.error(error);
        return no(500, 'The stand-in broke.');
      })
      .then(async (response) => {
        outgoing.writeHead(response.status, Object.fromEntries(response.headers));
        outgoing.end(Buffer.from(await response.arrayBuffer()));
      });
  });
}).listen(PORT, '127.0.0.1', () => console.warn(`Stand-in API on http://127.0.0.1:${PORT}`));
