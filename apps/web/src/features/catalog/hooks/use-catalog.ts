import { useLanguage } from '../../../shared/i18n/use-language';
import { matchesProduct } from '../product-label';
import { useQuery } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { catalogQuery } from '../queries/catalog.query';
import { useCatalogContext } from './catalog-provider';

export function useCatalog() {
  const { locale } = useLanguage();
  const { repository, store } = useCatalogContext();
  const search = useStore(store, (state) => state.search);
  const setSearch = useStore(store, (state) => state.setSearch);
  const query = useQuery(catalogQuery(repository));
  const products = (query.data ?? []).filter((product) => matchesProduct(product, search, locale));
  return {
    products,
    search,
    setSearch,
    loading: query.isPending,
    failed: query.isError,
    retry: () => {
      void query.refetch();
    },
  };
}
