import { useLanguage } from '../../../shared/i18n/use-language';
import { productName, matchesProduct } from '../product-label';
import { useQuery } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { catalogQuery } from '../queries/catalog.query';
import { useCatalogContext } from './catalog-provider';

export function useCatalog() {
  const { locale } = useLanguage();
  const { repository, store } = useCatalogContext();
  const search = useStore(store, (state) => state.search);
  const setSearch = useStore(store, (state) => state.setSearch);
  const category = useStore(store, (state) => state.category);
  const setCategory = useStore(store, (state) => state.setCategory);
  const { page, sort, setPage, setSort } = useStore(store);
  const query = useQuery(catalogQuery(repository));
  const products = (query.data ?? []).filter(
    (product) =>
      matchesProduct(product, search, locale) && (!category || product.category?.bg === category),
  );
  products.sort((a, b) =>
    sort === 'name'
      ? productName(a, 'bg').localeCompare(productName(b, 'bg'), 'bg') || a.id.localeCompare(b.id)
      : sort === 'priceAsc'
        ? a.priceCents - b.priceCents
        : b.priceCents - a.priceCents,
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(products.length / 12)));
  return {
    products: products.slice((currentPage - 1) * 12, currentPage * 12),
    total: products.length,
    page: currentPage,
    sort,
    setPage,
    setSort,
    heroImage: query.data?.find((product) => product.imageId)?.imageId,
    category,
    setCategory,
    categories: [
      ...new Map(
        (query.data ?? [])
          .flatMap((p) => (p.category ? [p.category] : []))
          .map((category) => [category.bg, category]),
      ).values(),
    ],

    search,
    setSearch,
    loading: query.isPending,
    failed: query.isError,
    retry: () => {
      void query.refetch();
    },
  };
}
