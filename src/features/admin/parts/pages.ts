/** How many rows the shop's own server sends at a time. */
export const PAGE_SIZE = 20;

/** The shop counts pages from 0. The pager counts from 1. */
export const pagerAt = (page: number, total: number) => ({
  page: page + 1,
  page_size: PAGE_SIZE,
  total,
  total_pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
});
