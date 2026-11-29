import { useDataGrid } from '../../../shared/data-grid/use-data-grid';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ManagedProduct, ProductInput } from '@magic/contracts';
import { createProductClient } from '../../../shared/api/product-client';
import { createProductsRepository } from '../api/products.repository';
import { AdminRequestError } from '../../../shared/api/admin-client';
export function useProducts() {
  const [repository] = useState(() => createProductsRepository(createProductClient()));
  const client = useQueryClient();
  const [editing, setEditing] = useState<ManagedProduct | 'new' | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ManagedProduct | null>(null);
  const grid = useDataGrid('products');
  const query = grid.query;
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['admin'] }),
      client.invalidateQueries({ queryKey: ['catalog'] }),
      client.invalidateQueries({ queryKey: ['product'] }),
    ]);
  };
  const onError = async (error: Error) => {
    if (error instanceof AdminRequestError && error.status === 409)
      await client.invalidateQueries({ queryKey: ['admin', 'products'] });
    if (error instanceof AdminRequestError && [401, 403].includes(error.status))
      await client.invalidateQueries({ queryKey: ['identity'] });
  };
  const save = useMutation({
    mutationFn: (product: ProductInput) =>
      repository.save(
        product,
        editing && editing !== 'new' ? { id: editing.id, revision: editing.revision } : undefined,
      ),
    onSuccess: async () => {
      setEditing(null);
      await refresh();
    },
    onError,
  });
  const archive = useMutation({
    mutationFn: (product: ManagedProduct) => repository.archive(product.id, product.revision),
    onSuccess: async () => {
      setArchiveTarget(null);
      await refresh();
    },
    onError,
  });
  const edit = (product: ManagedProduct | 'new' | null) => {
    save.reset();
    setEditing(product);
  };
  return {
    query,
    editing,
    edit,
    grid,
    save,
    archive,
    archiveTarget,
    setArchiveTarget,
    products: query.data?.items ?? [],
  };
}
