import { z, type ZodType } from 'zod';

/**
 * Two shapes the guides leave open. A list may come bare or under a name, and
 * one thing may come bare or under its own. Either is read the same way here.
 */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The list in a reply. One entry written wrongly is left out. When none can be read, the reply is not what we think it is. */
export const listIn = <T>(item: ZodType<T>) =>
  z.unknown().transform((data, context): T[] => {
    const list = Array.isArray(data) ? data : isRecord(data) ? Object.values(data).find(Array.isArray) : undefined;
    if (!list) {
      context.addIssue({ code: 'custom', message: 'there is no list in this reply' });
      return z.NEVER;
    }
    const read = (list as unknown[]).flatMap((entry) => {
      const { success, data: one } = item.safeParse(entry);
      return success ? [one] : [];
    });
    if (read.length === 0 && list.length > 0) {
      context.addIssue({ code: 'custom', message: 'nothing in this list could be read' });
      return z.NEVER;
    }
    return read;
  });

/** One thing, on its own or under its name. */
export const oneIn = <T>(name: string, item: ZodType<T>) =>
  z.preprocess((data) => (isRecord(data) && isRecord(data[name]) ? data[name] : data), item);

export const paginationSchema = z
  .object({ page: z.number(), page_size: z.number(), total: z.number(), total_pages: z.number() })
  .transform((p) => ({ page: p.page, total: p.total, pages: p.total_pages }));
export type Pagination = z.output<typeof paginationSchema>;

/** One page of a long list, with how much there is in all. */
export const pageOf = <T>(item: ZodType<T>) =>
  z.unknown().transform((data, context) => {
    const list = listIn(item).safeParse(data);
    if (!list.success) {
      context.addIssue({ code: 'custom', message: 'there is no list in this reply' });
      return z.NEVER;
    }
    const pages = paginationSchema.safeParse(isRecord(data) ? data['pagination'] : null).data;
    return { items: list.data, total: pages?.total ?? list.data.length, pages: pages?.pages ?? 1 };
  });
