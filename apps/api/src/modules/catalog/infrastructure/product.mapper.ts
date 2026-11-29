import { productSchema } from '@magic/contracts';

type CatalogRecord = {
  id: string;
  name: string;
  priceCents: number;
  currency: string;
  images?: string[];
  categoryBg?: string;
  categoryEn?: string;
  translations: { locale: string; name: string }[];
};
export function mapProduct(record: CatalogRecord) {
  return productSchema.parse({
    ...record,
    ...(record.images ? { imageId: record.images[0] ?? null } : {}),
    ...(record.categoryBg ? { category: { bg: record.categoryBg, en: record.categoryEn } } : {}),
    translations: Object.fromEntries(record.translations.map(({ locale, name }) => [locale, name])),
  });
}
