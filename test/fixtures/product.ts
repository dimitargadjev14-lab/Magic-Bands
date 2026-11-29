import type { ProductInput, ManagedProduct } from '../../packages/contracts/src';
export const productId = '00000000-0000-4000-8000-000000000010';
export const imageId = '00000000-0000-4000-8000-000000000020';
export const productInput: ProductInput = {
  names: { bg: 'Тестова гривна', en: 'Test bracelet' },
  descriptions: { bg: 'Ръчна изработка', en: 'Handmade' },
  category: { bg: 'Гривни', en: 'Bracelets' },
  active: true,
  customizable: false,
  images: [],
  variants: [
    {
      sku: 'TEST-20',
      names: { bg: '20 ластика', en: '20 bands' },
      priceCents: 150,
      fulfillment: 'stock',
      stock: 2,
    },
  ],
};
export const managedProduct: ManagedProduct = {
  ...productInput,
  id: productId,
  revision: 0,
  legacyId: null,
};
export const productRecord = {
  id: productId,
  name: productInput.names.bg,
  priceCents: 150,
  currency: 'EUR',
  active: true,
  customizable: false,
  revision: 0,
  legacyId: null,
  images: [],
  categoryBg: 'Гривни',
  categoryEn: 'Bracelets',
  translations: [
    {
      productId,
      locale: 'bg',
      name: productInput.names.bg,
      description: productInput.descriptions.bg,
    },
    {
      productId,
      locale: 'en',
      name: productInput.names.en,
      description: productInput.descriptions.en,
    },
  ],
  variants: [
    {
      sku: 'TEST-20',
      productId,
      nameBg: '20 ластика',
      nameEn: '20 bands',
      priceCents: 150,
      fulfillment: 'stock',
      stock: 2,
      active: true,
    },
  ],
};
