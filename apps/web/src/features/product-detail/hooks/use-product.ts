import { useLanguage } from '../../../shared/i18n/use-language';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ManagedProduct } from '@magic/contracts';
import { createProductClient } from '../../../shared/api/product-client';
import { createProductRepository } from '../api/product.repository';
export function useProduct(initial: ManagedProduct) {
  const { locale } = useLanguage();
  const [repository] = useState(() => createProductRepository(createProductClient()));
  const [sku, setSku] = useState(initial.variants[0]?.sku ?? '');
  const query = useQuery({
    queryKey: ['product', initial.id],
    queryFn: ({ signal }) => repository.detail(initial.id, signal),
    initialData: initial,
    retry: false,
  });
  useEffect(() => {
    document.title = query.data.names[locale] + ' — Magic Bands';
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute('content', query.data.descriptions[locale]);
  }, [query.data, locale]);
  const variant = query.data.variants.find((v) => v.sku === sku) ?? query.data.variants[0];
  return { query, variant, setSku };
}
