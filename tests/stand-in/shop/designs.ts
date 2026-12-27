import { randomUUID } from 'node:crypto';
import { invalid, no, ok, paged, refuse, signInFirst } from '../replies.ts';
import { CLOUD, now, shopperOf, state } from '../state.ts';
import type { Ask, Design } from '../types.ts';
import { asking } from './accounts.ts';

const designerOf = (d: Design) => {
  const by = shopperOf(d.shopper);
  return by?.display_name || (by?.name.split(' ')[0] ?? 'Somebody');
};

const mine = ({ likedBy: _liked, reports: _reports, shopper: _shopper, artwork: _artwork, try_ons: _tried, ...d }: Design) => d;
const shown = (d: Design, viewer: string | undefined) => ({
  id: d.id,
  title: d.title,
  description: d.description,
  colour_id: d.colour_id,
  front_url: d.front_url,
  back_url: d.back_url,
  preview_url: d.preview_url,
  variant_id: `design.${d.id}`,
  designer: designerOf(d),
  likes: d.likedBy.size,
  try_ons: d.try_ons,
  liked: viewer !== undefined && d.likedBy.has(viewer),
  published_at: d.published_at,
});
/** With what only the shop should see. */
export const forReview = ({ likedBy, artwork: _artwork, shopper, ...d }: Design) => ({
  ...d,
  likes: likedBy.size,
  designer: { name: shopperOf(shopper)?.name ?? 'Somebody', email: shopperOf(shopper)?.email ?? null },
  reports: d.reports.map(({ reason, note, settled }) => ({ reason, note, settled })),
  open_reports: d.reports.filter((r) => !r.settled).length,
});

async function readForm(form: FormData, design: Design): Promise<void> {
  for (const key of ['title', 'description', 'colour_id'] as const) {
    const value = form.get(key);
    if (typeof value === 'string') design[key] = value;
  }
  const artwork = form.get('artwork');
  if (artwork instanceof Blob) design.artwork = JSON.parse(await artwork.text());
  for (const part of ['front', 'back', 'preview'] as const) {
    const file = form.get(part);
    if (!(file instanceof Blob)) continue;
    // A new address for every upload, as Cloudinary gives out.
    const name = `${design.id}.${part}.${Date.now()}.png`;
    state.files.set(name, new Uint8Array(await file.arrayBuffer()));
    design[`${part}_url`] = `${CLOUD}/designs/${name}`;
  }
  design.updated_at = now();
}

function publish(design: Design): Response | null {
  if (design.status === 'hidden') return refuse(409, 'DESIGN_HIDDEN', 'The shop took this design down.');
  if (!(design.front_url || design.back_url) || !design.preview_url)
    return refuse(400, 'NOTHING_TO_PUBLISH', 'Draw something on it first.');
  design.status = state.settings.designs_need_approval ? 'pending' : 'published';
  design.published_at ??= now();
  return null;
}

async function own(ask: Ask): Promise<Response> {
  const me = asking(ask);
  if (!me) return signInFirst();
  const [, , id, act] = ask.path.split('/');
  const all = state.designs.filter((d) => d.shopper === me.id);
  if (!id) {
    if (ask.method === 'GET') return ok('Designs retrieved.', { designs: all.map(mine), total: all.length });
    if (!ask.form?.get('title') || !ask.form.get('colour_id')) return invalid({ title: 'Give it a name.' });
    const made: Design = {
      id: randomUUID(),
      shopper: me.id,
      title: '',
      description: null,
      colour_id: '',
      artwork: null,
      front_url: null,
      back_url: null,
      preview_url: null,
      status: 'draft',
      hidden_reason: null,
      likedBy: new Set(),
      try_ons: 0,
      reports: [],
      created_at: now(),
      updated_at: now(),
      published_at: null,
    };
    await readForm(ask.form, made);
    if (ask.form.get('publish') === 'true') {
      const problem = publish(made);
      if (problem) return problem;
    }
    state.designs.unshift(made);
    return ok('Design saved.', mine(made), 201);
  }
  const design = all.find((d) => d.id === id);
  if (!design) return refuse(404, 'NOT_FOUND', 'Design not found.');
  if (act === 'publish') return publish(design) ?? ok('Design published.', mine(design));
  if (act === 'unpublish') {
    if (design.status !== 'hidden') design.status = 'draft';
    return ok('Design taken out of the lookbook.', mine(design));
  }
  if (ask.method === 'DELETE') {
    state.designs = state.designs.filter((d) => d !== design);
    return ok('Design deleted.', {});
  }
  if (ask.method === 'PATCH' && ask.form) await readForm(ask.form, design);
  return ok('Design retrieved.', { ...mine(design), artwork: design.artwork });
}

/** Tees people drew, and the lookbook they share. */
export async function designs(ask: Ask): Promise<Response | null> {
  if (ask.path.startsWith('/designs')) return own(ask);
  if (!ask.path.startsWith('/lookbook')) return null;
  const me = asking(ask)?.id;
  const [, , id, act] = ask.path.split('/');
  const open = state.designs.filter((d) => d.status === 'published');
  if (!id) {
    const by =
      ask.query.get('sort') === 'popular'
        ? (a: Design, b: Design) => b.likedBy.size - a.likedBy.size
        : (a: Design, b: Design) => b.published_at!.localeCompare(a.published_at!);
    return paged(
      'Lookbook retrieved.',
      'designs',
      open.toSorted(by).map((d) => shown(d, me)),
      ask.query,
    );
  }
  const design = open.find((d) => d.id === id);
  if (!design) return no(404, 'Design not found.', { code: 'NOT_FOUND' });
  if (!act) return ok('Design retrieved.', shown(design, me));
  if (!me) return signInFirst();
  if (act === 'like') {
    if (ask.method === 'PUT') design.likedBy.add(me);
    else design.likedBy.delete(me);
    return ok('Done.', { liked: design.likedBy.has(me), likes: design.likedBy.size });
  }
  design.reports.push({ reason: String(ask.body['reason']), note: (ask.body['note'] as string) ?? null, settled: false });
  return ok('Thank you for telling us.', {}, 201);
}
