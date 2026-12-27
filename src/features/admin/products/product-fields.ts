import { API_CATEGORIES, type ApiCategory } from '@/domain/catalog/feed';
import type { AssetKind, Finish, Mode, Product, SizeSpec } from '@/domain/catalog/schema';
import { FIT_POINT_INFO, FIT_POINTS, type FitPoint } from '@/domain/measurements';
import type { AdminProduct } from '../api';

/** Everything a garment can be measured at, in centimetres. Circumferences go the full way around. */
export const CHART_POINTS = [...FIT_POINTS, 'length', 'sleeve', 'bicep', 'cuff', 'hem', 'rise'] as const;
export type ChartPoint = (typeof CHART_POINTS)[number];
const OTHER: Record<Exclude<ChartPoint, FitPoint>, string> = {
  length: 'Length',
  sleeve: 'Sleeve',
  bicep: 'Upper arm',
  cuff: 'Cuff',
  hem: 'Hem',
  rise: 'Rise',
};
export const pointLabel = (p: ChartPoint): string =>
  p in OTHER ? OTHER[p as keyof typeof OTHER] : FIT_POINT_INFO[p as FitPoint].label;

/** One size as it stands in the form: text, because that is what is being typed. */
export interface SizeRow {
  /** Kept by the browser, so a row keeps its focus while its label changes. */
  key: number;
  /** Null until it is saved. Its id then comes from the label. */
  id: string | null;
  label: string;
  garment: Partial<Record<ChartPoint, string>>;
  foot: string;
  available: boolean;
}
export interface ColorRow {
  key: number;
  label: string;
  hex: string;
}
/** How much roomier than the body the piece should be at one point. */
export interface BandRow {
  min: string;
  max: string;
  critical: boolean;
}

/** The whole form as it is typed. */
export interface Fields {
  id: string;
  name: string;
  summary: string;
  material: string;
  stretch: 'none' | 'low' | 'high' | '';
  category: ApiCategory;
  /** In naira. Empty while the piece only has a sample price. */
  price: string;
  system: SizeSpec['system'];
  provenance: SizeSpec['provenance'];
  points: readonly ChartPoint[];
  sizes: readonly SizeRow[];
  /** The row that is chosen for somebody who has not chosen. */
  usual: number;
  bands: Partial<Record<FitPoint, BandRow>>;
  modes: readonly Mode[];
  /** Only while it is new. Afterwards colours are changed one at a time. */
  colors: readonly ColorRow[];
  kind: AssetKind;
  finish: Finish;
  covers: string;
  owner: string;
  license: string;
  hero: boolean;
  fresh: boolean;
  isActive: boolean;
  sortOrder: string;
}

let keys = 0;
export const newKey = (): number => ++keys;
export const blankSize = (label = ''): SizeRow => ({ key: newKey(), id: null, label, garment: {}, foot: '', available: true });
export const blankColor = (): ColorRow => ({ key: newKey(), label: '', hex: '#6747e0' });

export function blank(): Fields {
  const sizes = ['S', 'M', 'L'].map(blankSize);
  return {
    id: '',
    name: '',
    summary: '',
    material: '',
    stretch: '',
    category: 'tops',
    price: '',
    system: 'alpha',
    provenance: 'measured',
    points: ['chest', 'waist', 'hip', 'length'],
    sizes,
    usual: sizes[1]!.key,
    bands: {},
    modes: ['photo'],
    colors: [blankColor()],
    kind: 'top',
    finish: 'jersey',
    covers: '0',
    owner: 'RackFit Studio',
    license: 'Original work',
    hero: false,
    fresh: true,
    isActive: true,
    sortOrder: '0',
  };
}

/** A price the shop really charges, as opposed to a sample. */
export const isPriced = ({ currency, placeholder }: Product['price']): boolean => currency === 'NGN' && !placeholder;

export function toFields(p: AdminProduct): Fields {
  const sizes = p.sizes.map((s) => ({
    key: newKey(),
    id: s.id,
    label: s.label,
    garment: Object.fromEntries(Object.entries(s.garment).map(([point, cm]) => [point, String(cm)])),
    foot: s.footLengthMm === undefined ? '' : String(s.footLengthMm),
    available: s.available,
  }));
  return {
    id: p.id,
    name: p.name,
    summary: p.summary,
    material: p.material,
    stretch: p.stretch ?? '',
    category: API_CATEGORIES.find((c) => c === p.category) ?? 'tops',
    price: isPriced(p.price) ? String(p.price.amount) : '',
    system: p.sizes[0]?.system ?? 'alpha',
    provenance: p.sizes[0]?.provenance ?? 'measured',
    points: CHART_POINTS.filter((point) => p.sizes.some((s) => s.garment[point] !== undefined)),
    sizes,
    usual: (sizes.find((s) => s.id === p.defaultSizeId) ?? sizes[0]!).key,
    bands: Object.fromEntries(
      Object.entries(p.easeBands).map(([point, b]) => [point, { min: String(b.min), max: String(b.max), critical: b.critical }]),
    ),
    modes: p.modes,
    colors: [],
    kind: p.asset.kind,
    finish: p.asset.finish,
    covers: String(p.asset.coversFootCm),
    owner: p.rights.owner,
    license: p.rights.license,
    hero: p.hero,
    fresh: p.fresh,
    isActive: p.isActive,
    sortOrder: String(p.sortOrder),
  };
}
