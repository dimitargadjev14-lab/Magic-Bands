import { useQuery } from '@tanstack/react-query';
import { useStore } from 'zustand';
import { catalogQuery } from '../queries/catalog.query';
import { useCatalogContext } from './catalog-provider';

export function useCatalog() {
  const { repository, store } = useCatalogContext();
  const search = useStore(store, (state) => state.search);
  const setSearch = useStore(store, (state) => state.setSearch);
  const query = useQuery(catalogQuery(repository));
  const products = (query.data ?? []).filter((product) =>
    product.name.toLocaleLowerCase('bg').includes(search.trim().toLocaleLowerCase('bg')),
  );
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
