import type { Locale, ManagedProduct } from '@magic/contracts';
export function productMetadata(product: ManagedProduct | null, locale: Locale) {
  if (!product) return { robots: { index: false, follow: false } };
  return {
    title: product.names[locale] + ' — Magic Bands',
    description: product.descriptions[locale],
    alternates: { canonical: '/products/' + product.id },
    openGraph: {
      title: product.names[locale],
      description: product.descriptions[locale],
      type: 'website' as const,
      url: '/products/' + product.id,
      images: product.images.map((id) => ({ url: '/api/media/' + id, alt: product.names[locale] })),
    },
  };
}
export function productStructuredData(product: ManagedProduct, locale: Locale) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.names[locale],
    description: product.descriptions[locale],
    offers: product.variants
      .filter(
        (v) => !product.customizable && v.priceCents !== null && v.fulfillment !== 'unspecified',
      )
      .map((v) => ({
        '@type': 'Offer',
        sku: v.sku,
        price: (Number(v.priceCents) / 100).toFixed(2),
        priceCurrency: 'EUR',
        availability:
          v.fulfillment === 'stock'
            ? (v.stock ?? 0) > 0
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock'
            : 'https://schema.org/PreOrder',
      })),
  }).replace(/</g, '\\u003c');
}
