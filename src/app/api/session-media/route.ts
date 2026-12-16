import { getContainer } from '@/server/container';
import { endSession, noStore, readCaller, requireSameOrigin, respond } from '@/server/http';

export function DELETE(): Promise<Response> {
  return respond(async () => {
    await requireSameOrigin();
    const caller = await readCaller();
    const cleared = caller ? await getContainer().tryOns.clearSession(caller.sessionId) : 0;
    await endSession();
    return Response.json({ cleared }, { headers: noStore });
  });
}
