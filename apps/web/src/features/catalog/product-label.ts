import type { Locale, Product } from '@magic/contracts';

export function productName(product: Product, locale: Locale) {
  return product.translations?.[locale] ?? product.name;
}
export function matchesProduct(product: Product, search: string, locale: Locale) {
  const needle = search.trim().toLocaleLowerCase(locale);
  return [product.name, ...Object.values(product.translations ?? {})].some((name) =>
    name.toLocaleLowerCase(locale).includes(needle),
  );
}
