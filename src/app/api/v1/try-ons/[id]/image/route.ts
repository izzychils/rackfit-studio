import { getContainer } from '@/server/container';
import { requireCaller, respond } from '@/server/http';

/**
 * Passes the finished image through untouched, which keeps the provider's
 * AI-generated metadata in the file and lets us cut access off on delete.
 */
export function GET(_request: Request, { params }: RouteContext<'/api/v1/try-ons/[id]/image'>): Promise<Response> {
  return respond(async () => {
    const { sessionId } = await requireCaller();
    const { body, contentType } = await getContainer().tryOns.openImage(sessionId, (await params).id);
    return new Response(body, {
      headers: {
        'content-type': contentType,
        'cache-control': 'private, no-store',
        'content-disposition': 'inline; filename="rackfit-ai-preview"',
      },
    });
  });
}
