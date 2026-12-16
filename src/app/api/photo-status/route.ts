import { getContainer } from '@/server/container';
import { noStore, readCaller, respond } from '@/server/http';

export function GET(): Promise<Response> {
  return respond(async () => Response.json(await getContainer().tryOns.status(await readCaller()), { headers: noStore }));
}
