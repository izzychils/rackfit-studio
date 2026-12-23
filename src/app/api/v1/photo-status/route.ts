import { getContainer } from '@/server/container';
import { readCaller, reply, respond } from '@/server/http';

export function GET(): Promise<Response> {
  return respond(async () =>
    reply('Photo try-on status retrieved successfully.', await getContainer().tryOns.status(await readCaller())),
  );
}
