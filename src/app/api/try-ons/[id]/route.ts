import { getContainer } from '@/server/container';
import { noStore, requireCaller, respond } from '@/server/http';

export function GET(_request: Request, { params }: RouteContext<'/api/try-ons/[id]'>): Promise<Response> {
  return respond(async () => {
    const { sessionId } = await requireCaller();
    const view = await getContainer().tryOns.get(sessionId, (await params).id);
    return Response.json(view, { headers: noStore });
  });
}
