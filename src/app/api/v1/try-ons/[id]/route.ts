import { toWire } from '@/domain/try-on/wire';
import { getContainer } from '@/server/container';
import { reply, requireCaller, respond } from '@/server/http';

export function GET(_request: Request, { params }: RouteContext<'/api/v1/try-ons/[id]'>): Promise<Response> {
  return respond(async () => {
    const { sessionId } = await requireCaller();
    const view = await getContainer().tryOns.get(sessionId, (await params).id);
    return reply('Try-on retrieved successfully.', toWire(view));
  });
}
