import { localeSchema } from './index';
import { catalogSchema, productSchema } from './index';
const product = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Гривна',
  priceCents: 120,
  currency: 'EUR',
};
test('validates catalog and rejects invalid commerce data', () => {
  expect(catalogSchema.parse([product])).toEqual([product]);
  for (const update of [
    { priceCents: -1 },
    { priceCents: 1.5 },
    { currency: 'USD' },
    { id: 'bad' },
    { name: '' },
  ]) {
    expect(productSchema.safeParse({ ...product, ...update }).success).toBe(false);
  }
});

test('public locale contract accepts only supported storefront languages', () => {
  expect(localeSchema.parse('bg')).toBe('bg');
  expect(localeSchema.parse('en')).toBe('en');
  expect(localeSchema.safeParse('fr').success).toBe(false);
});
