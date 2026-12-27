import { createProductSchema, productInputSchema, type ProductDetail, type ProductForm } from '@/domain/shop/contract';
import { FIT_POINT_INFO, FIT_POINTS } from '@/domain/measurements';
import type { FieldError } from '@/lib/api';
import { nairaText, readNaira } from '../../parts/money';

/** Everything a garment can be measured at, in centimetres. Circumferences go the full way around. */
export const CHART_POINTS = [...FIT_POINTS, 'length', 'sleeve', 'bicep', 'cuff', 'hem', 'rise'] as const;
export type ChartPoint = (typeof CHART_POINTS)[number];
const OTHER: Record<Exclude<ChartPoint, keyof typeof FIT_POINT_INFO>, string> = {
  length: 'Length',
  sleeve: 'Sleeve',
  bicep: 'Upper arm',
  cuff: 'Cuff',
  hem: 'Hem',
  rise: 'Rise',
};
export const pointLabel = (p: ChartPoint): string =>
  p in OTHER ? OTHER[p as keyof typeof OTHER] : FIT_POINT_INFO[p as 'chest'].label;

/** One size as it stands in the form: text, because that is what is being typed. */
export interface SizeRow {
  /** Kept by the browser, so a row keeps its focus while its label changes. */
  key: number;
  id: string | null;
  label: string;
  measurements: Partial<Record<ChartPoint, string>>;
  foot: string;
}
export interface ColorRow {
  key: number;
  id: string | null;
  label: string;
  hex: string;
  picture: string | null;
}

export interface Fields {
  name: string;
  summary: string;
  material: string;
  stretch: 'none' | 'low' | 'high' | '';
  categoryId: string;
  sizeSystem: ProductForm['sizeSystem'];
  measurementType: ProductForm['measurementType'];
  points: ChartPoint[];
  sizes: SizeRow[];
  colors: ColorRow[];
  price: string;
  design: { front: boolean; back: boolean; width: string; height: string; fee: string; days: string };
}

let keys = 0;
export const newKey = (): number => ++keys;
export const blankSize = (label = ''): SizeRow => ({ key: newKey(), id: null, label, measurements: {}, foot: '' });
export const blankColor = (): ColorRow => ({ key: newKey(), id: null, label: '', hex: '#6747e0', picture: null });

export const blank = (): Fields => ({
  name: '',
  summary: '',
  material: '',
  stretch: '',
  categoryId: '',
  sizeSystem: 'alpha',
  measurementType: 'garment',
  points: ['chest', 'waist', 'hip', 'length'],
  sizes: ['S', 'M', 'L'].map(blankSize),
  colors: [blankColor()],
  price: '',
  design: { front: false, back: false, width: '29', height: '35', fee: '', days: '2' },
});

export function toFields(p: ProductDetail): Fields {
  const used = CHART_POINTS.filter((point) => p.sizes.some((s) => s.measurements?.[point] !== undefined));
  return {
    name: p.name,
    summary: p.summary ?? '',
    material: p.material ?? '',
    stretch: p.stretch ?? '',
    categoryId: p.categoryId,
    sizeSystem: p.sizeSystem,
    measurementType: p.measurementType,
    points: used,
    sizes: p.sizes.map((s) => ({
      key: newKey(),
      id: s.id,
      label: s.label,
      measurements: Object.fromEntries(Object.entries(s.measurements ?? {}).map(([k, v]) => [k, String(v)])),
      foot: s.footLengthMm === undefined ? '' : String(s.footLengthMm),
    })),
    colors: p.colors.map((c) => ({ key: newKey(), id: c.id, label: c.label, hex: c.hex, picture: c.picture ?? null })),
    price: nairaText(p.priceKobo),
    design: {
      front: p.design.sides.includes('front'),
      back: p.design.sides.includes('back'),
      width: String(p.design.widthCm ?? 29),
      height: String(p.design.heightCm ?? 35),
      fee: nairaText(p.design.feeKobo),
      days: String(p.design.days),
    },
  };
}

/** "Ocean Blue" as an id: "ocean-blue". */
export const toSlug = (text: string): string =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

const numberOf = (text: string): number => (text.trim() === '' ? Number.NaN : Number(text));

export type Read<T> = { ok: true; value: T } | { ok: false; errors: FieldError[] };

/** Turns the form into what the server takes, using the server's own rules. */
export function readFields(f: Fields, id?: string): Read<ProductForm & { id?: string }> {
  const errors: FieldError[] = [];
  const priceKobo = readNaira(f.price);
  if (priceKobo === null) errors.push({ field: 'priceKobo', message: 'Write a price in naira, like 12500.' });
  const prints = f.design.front || f.design.back;
  const feeKobo = f.design.fee.trim() ? readNaira(f.design.fee) : 0;
  if (feeKobo === null) errors.push({ field: 'design.feeKobo', message: 'Write a fee in naira, like 3500.' });
  const value = {
    ...(id !== undefined && { id }),
    name: f.name,
    summary: f.summary,
    material: f.material,
    stretch: f.stretch || null,
    categoryId: f.categoryId,
    sizeSystem: f.sizeSystem,
    measurementType: f.measurementType,
    sizes: f.sizes.map((s) => ({
      id: s.id ?? toSlug(s.label),
      label: s.label,
      measurements: Object.fromEntries(
        f.points.flatMap((p) => {
          const text = s.measurements[p]?.trim();
          return text ? [[p, Number(text)]] : [];
        }),
      ),
      ...(s.foot.trim() && { footLengthMm: Number(s.foot) }),
    })),
    colors: f.colors.map((c) => ({ id: c.id ?? toSlug(c.label), label: c.label, hex: c.hex, picture: c.picture })),
    priceKobo: priceKobo ?? 0,
    design: {
      sides: [...(f.design.front ? (['front'] as const) : []), ...(f.design.back ? (['back'] as const) : [])],
      widthCm: prints ? numberOf(f.design.width) : null,
      heightCm: prints ? numberOf(f.design.height) : null,
      feeKobo: feeKobo ?? 0,
      days: numberOf(f.design.days || '0'),
    },
  };
  const parsed = (id === undefined ? productInputSchema : createProductSchema).safeParse(value);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path.join('.');
      // An empty name makes an empty id. One message about it is enough.
      if (/\.id$/.test(field))
        errors.push({ field: field.replace(/id$/, 'label'), message: 'Give it a name with letters or numbers.' });
      else errors.push({ field, message: issue.code === 'invalid_type' ? 'Write a number.' : issue.message });
    }
  }
  const twice = (rows: { id: string }[]) => new Set(rows.map((r) => r.id)).size !== rows.length;
  if (twice(value.sizes)) errors.push({ field: 'sizes', message: 'Two sizes have the same name.' });
  if (twice(value.colors)) errors.push({ field: 'colors', message: 'Two colours have the same name.' });
  return errors.length > 0 ? { ok: false, errors } : { ok: true, value };
}
