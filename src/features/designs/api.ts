import { z } from 'zod';
import {
  DESIGN_STATUSES,
  likeSchema,
  lookbookSchema,
  myDesignsSchema,
  oneCommunitySchema,
  oneDesignSchema,
  savedDesignSchema,
  type DesignStatus,
  type ReportReason,
} from '@/domain/design/contract';
import { oneIn } from '@/domain/wire';
import { nothing, shop } from '@/lib/shop-api';

export const LOOKBOOK_SORTS = ['newest', 'popular'] as const;
export type LookbookSort = (typeof LOOKBOOK_SORTS)[number];
export const PAGE_SIZE = 12;

const mine = (id: string) => `/designs/${encodeURIComponent(id)}`;
const shown = (id: string) => `/lookbook/${encodeURIComponent(id)}`;

/** Publishing can end in "pending", when the shop looks at designs first. */
const statusOr = (usual: DesignStatus) =>
  oneIn(
    'design',
    z
      .object({ status: z.enum(DESIGN_STATUSES) })
      .partial()
      .nullish(),
  ).transform((d) => d?.status ?? usual);

/** Tees that belong to whoever is signed in. */
export const designApi = {
  list: () => shop('/designs', myDesignsSchema),
  read: (id: string) => shop(mine(id), oneDesignSchema),
  create: (body: FormData) => shop('/designs', savedDesignSchema, { method: 'POST', body }),
  /** Only what is in the form changes. */
  change: (id: string, body: FormData) => shop(mine(id), nothing, { method: 'PATCH', body }),
  publish: (id: string) => shop(`${mine(id)}/publish`, statusOr('published'), { method: 'POST', repeatable: true }),
  unpublish: (id: string) => shop(`${mine(id)}/unpublish`, statusOr('draft'), { method: 'POST', repeatable: true }),
  remove: (id: string) => shop(mine(id), nothing, { method: 'DELETE' }),
};

/** Tees people chose to show everybody. */
export const lookbookApi = {
  page: (sort: LookbookSort, page: number) => shop(`/lookbook?sort=${sort}&page=${page}&page_size=${PAGE_SIZE}`, lookbookSchema),
  read: (id: string) => shop(shown(id), oneCommunitySchema),
  like: (id: string, liked: boolean) => shop(`${shown(id)}/like`, likeSchema.nullish(), { method: liked ? 'PUT' : 'DELETE' }),
  report: (id: string, body: { reason: ReportReason; note?: string }) =>
    shop(`${shown(id)}/report`, nothing, { method: 'POST', body }),
};
