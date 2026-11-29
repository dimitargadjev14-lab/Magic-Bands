import { matchesProduct, productName } from './product-label';
const product = { id: 'id', name: 'Гривна', priceCents: 120, currency: 'EUR' as const };
test('uses translations with source-name fallback and searches all languages', () => {
  const translated = { ...product, translations: { en: 'Bracelet' } };
  expect(productName(translated, 'en')).toBe('Bracelet');
  expect(productName(translated, 'bg')).toBe('Гривна');
  expect(productName(product, 'en')).toBe('Гривна');
  expect(matchesProduct(translated, ' ГРИВНА ', 'en')).toBe(true);
  expect(matchesProduct(translated, 'bracelet', 'bg')).toBe(true);
  expect(matchesProduct(product, 'missing', 'en')).toBe(false);
});
