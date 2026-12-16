import { getContainer } from '@/server/container';
import { noStore } from '@/server/http';

/** For uptime checks. Fails if the environment is misconfigured. */
export async function GET(): Promise<Response> {
  try {
    const { mode } = await getContainer().tryOns.status(null);
    return Response.json({ ok: true, photoTryOn: mode }, { headers: noStore });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: noStore });
  }
}
