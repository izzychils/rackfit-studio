import { PRINT_SIDES, saveDesignSchema, type PrintSide } from '@/domain/shop/contract';
import { ShopError } from '@/domain/shop/errors';
import { printingOf, saveDesign } from '@/server/shop/designs';
import { checked, limit, read, reply, visitorOf, write } from '@/server/shop/http';
import { MAX_PICTURE_BYTES } from '@/server/shop/media';

async function fileOf(form: FormData, name: string): Promise<Uint8Array | null> {
  const file = form.get(name);
  if (!(file instanceof File)) return null;
  if (file.size > MAX_PICTURE_BYTES) throw new ShopError('PICTURE_TOO_LARGE');
  return new Uint8Array(await file.arrayBuffer());
}

/** Whether a piece can be printed on, and for how much. */
export const GET = read(async ({ shop, query }) => reply(await printingOf(shop, query.get('product') ?? '')));

/** Takes the placement as JSON, and one picture of the finished artwork per side. */
export const POST = write(async ({ shop, request }) => {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_PICTURE_BYTES * 3) throw new ShopError('PICTURE_TOO_LARGE');
  await limit('designs', 30, 3600);
  const form = await request.formData().catch(() => {
    throw new ShopError('INVALID_REQUEST');
  });
  const text = form.get('design');
  let raw: unknown = null;
  try {
    raw = typeof text === 'string' ? JSON.parse(text) : null;
  } catch {
    // Checked below, where it fails with a proper message.
  }
  const { mayUse: _, ...input } = checked(raw, saveDesignSchema);
  const artwork: Partial<Record<PrintSide, Uint8Array>> = {};
  for (const side of PRINT_SIDES) {
    const bytes = await fileOf(form, side);
    if (bytes) artwork[side] = bytes;
  }
  const { owner } = await visitorOf(shop, { start: true });
  return reply(await saveDesign(shop, { ...input, owner, artwork, preview: await fileOf(form, 'preview') }), 'Saved', 201);
});
