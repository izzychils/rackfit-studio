import { revalidateTag } from 'next/cache';
import { apiOrigin } from '@/config/api-origin';
import { API } from '@/domain/try-on/wire';
import { noStore } from '@/server/http';
import { CATALOGUE_TAG } from '@/server/live-catalogue';

/**
 * The dashboard calls this after changing a product, so the shop shows it on
 * the next visit instead of within a minute. The API decides who is an admin.
 */
export async function POST(request: Request): Promise<Response> {
  const origin = apiOrigin();
  const authorization = request.headers.get('authorization');
  if (!origin || !authorization) return new Response(null, { status: 401, headers: noStore });
  const profile = await fetch(`${origin}${API}/admin/auth/profile`, {
    headers: { authorization },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!profile?.ok) return new Response(null, { status: profile ? 401 : 502, headers: noStore });
  revalidateTag(CATALOGUE_TAG, { expire: 0 });
  return new Response(null, { status: 204, headers: noStore });
}
