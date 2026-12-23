import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { categorySchema } from '@/domain/catalog/schema';
import { SORTS, type ShopQuery } from '@/domain/catalog/search';

/** Filters live in the address bar, so a search can be shared or reloaded. */
export function useShopQuery(): [ShopQuery, (change: Partial<ShopQuery>) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const query = useMemo<ShopQuery>(() => {
    const category = categorySchema.safeParse(params.get('category'));
    return {
      text: params.get('q') ?? '',
      category: category.success ? category.data : params.get('category') === 'other' ? 'other' : 'all',
      sort: SORTS.find((s) => s === params.get('sort')) ?? 'featured',
    };
  }, [params]);

  const change = useCallback(
    (next: Partial<ShopQuery>) => {
      const { text, category, sort } = { ...query, ...next };
      const q = new URLSearchParams();
      if (text) q.set('q', text);
      if (category !== 'all') q.set('category', category);
      if (sort !== 'featured') q.set('sort', sort);
      const search = q.toString();
      router.replace(search ? `${path}?${search}` : path, { scroll: false });
    },
    [query, router, path],
  );
  return [query, change];
}
