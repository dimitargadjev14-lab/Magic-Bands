import { queryOptions } from '@tanstack/react-query';
import type { CatalogRepository } from '../api/catalog.repository';

export function catalogQuery(repository: CatalogRepository) {
  return queryOptions({
    queryKey: ['catalog'],
    queryFn: ({ signal }) => repository.list(signal),
    staleTime: 60_000,
    retry: false,
  });
}
