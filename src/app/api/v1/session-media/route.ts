import { getContainer } from '@/server/container';
import { endSession, readCaller, reply, requireSameOrigin, respond } from '@/server/http';

export function DELETE(): Promise<Response> {
  return respond(async () => {
    await requireSameOrigin();
    const caller = await readCaller();
    const cleared = caller ? await getContainer().tryOns.clearSession(caller.sessionId) : 0;
    await endSession();
    return reply('Session media cleared.', { cleared });
  });
}
