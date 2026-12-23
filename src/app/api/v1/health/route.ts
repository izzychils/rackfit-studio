import { getContainer } from '@/server/container';
import { noStore, reply } from '@/server/http';

/** For uptime checks. Fails if the environment is misconfigured. */
export async function GET(): Promise<Response> {
  try {
    const { mode } = await getContainer().tryOns.status(null);
    return reply('Service is healthy.', { ok: true, photo_try_on: mode, cache: 'built-in' });
  } catch {
    const body = { status: 'failure', status_code: 503, message: 'Service is not healthy.', data: { ok: false } };
    return Response.json(body, { status: 503, headers: noStore });
  }
}
