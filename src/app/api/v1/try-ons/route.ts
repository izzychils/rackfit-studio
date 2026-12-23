import { MAX_UPLOAD_BYTES, tryOnFieldsSchema } from '@/domain/try-on/contract';
import { TryOnError } from '@/domain/try-on/failures';
import { toWire } from '@/domain/try-on/wire';
import { getContainer } from '@/server/container';
import { ensureCaller, reply, requireSameOrigin, respond } from '@/server/http';

export const maxDuration = 60;

/** Room for the form fields and multipart boundaries around the photo. */
const MAX_BODY_BYTES = MAX_UPLOAD_BYTES + 64 * 1024;

export function POST(request: Request): Promise<Response> {
  return respond(async () => {
    await requireSameOrigin();
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) throw new TryOnError('IMAGE_TOO_LARGE');

    const form = await request.formData().catch(() => null);
    const photo = form?.get('photo');
    if (!form || !(photo instanceof File)) throw new TryOnError('INVALID_REQUEST');
    if (photo.size > MAX_UPLOAD_BYTES) throw new TryOnError('IMAGE_TOO_LARGE');
    const fields = tryOnFieldsSchema.safeParse(Object.fromEntries([...form].filter(([, value]) => typeof value === 'string')));
    if (!fields.success) {
      const consent = fields.error.issues.some((i) => ['adult', 'photo_rights', 'consent_version'].includes(String(i.path[0])));
      throw new TryOnError(consent ? 'CONSENT_REQUIRED' : 'INVALID_REQUEST');
    }

    const caller = await ensureCaller();
    const view = await getContainer().tryOns.create(caller, {
      variantId: fields.data.variant_id,
      idempotencyKey: fields.data.idempotency_key,
      photo: new Uint8Array(await photo.arrayBuffer()),
    });
    return reply('Try-on started.', toWire(view), 202);
  });
}
