import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { productInputSchema } from '@magic/contracts';
import type { ProductInput, ProductVariant } from '@magic/contracts';
import { createProductClient } from '../../../shared/api/product-client';
import { createProductsRepository } from '../api/products.repository';
export function blankVariant(): ProductVariant {
  return {
    sku: `MB-${crypto.randomUUID().replaceAll('-', '').slice(0, 16).toUpperCase()}`,
    names: { bg: 'Стандартен', en: 'Standard' },
    priceCents: 100,
    fulfillment: 'stock',
    stock: 0,
  };
}
export function useProductEditor(
  initial: ProductInput | null,
  save: (input: ProductInput) => void,
) {
  const [draft, setDraft] = useState<ProductInput>(() =>
    initial
      ? {
          names: initial.names,
          descriptions: initial.descriptions,
          category: initial.category,
          images: initial.images,
          variants: initial.variants,
          active: initial.active,
          customizable: initial.customizable,
        }
      : {
          names: { bg: '', en: '' },
          descriptions: { bg: '', en: '' },
          category: { bg: 'Гривни', en: 'Bracelets' },
          images: [],
          variants: [blankVariant()],
          active: false,
          customizable: false,
        },
  );
  const [invalid, setInvalid] = useState(false);
  const [repository] = useState(() => createProductsRepository(createProductClient()));
  const upload = useMutation({
    mutationFn: repository.upload,
    onSuccess: ({ id }) => setDraft((d) => ({ ...d, images: [...d.images, id] })),
  });
  const patch = (value: Partial<ProductInput>) => setDraft((d) => ({ ...d, ...value }));
  const variant = (index: number, value: Partial<ProductVariant>) =>
    setDraft((d) => ({
      ...d,
      variants: d.variants.map((v, i) => (i === index ? { ...v, ...value } : v)),
    }));
  return {
    draft,
    patch,
    variant,
    invalid,
    upload,
    submit: () => {
      const result = productInputSchema.safeParse(draft);
      setInvalid(!result.success);
      if (result.success) save(result.data);
    },
  };
}
