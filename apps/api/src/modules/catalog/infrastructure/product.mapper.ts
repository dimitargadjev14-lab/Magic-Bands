import { productSchema } from '@magic/contracts';

type CatalogRecord = {
  id: string;
  name: string;
  priceCents: number;
  currency: string;
  translations: { locale: string; name: string }[];
};
export function mapProduct(record: CatalogRecord) {
  return productSchema.parse({
    ...record,
    translations: Object.fromEntries(record.translations.map(({ locale, name }) => [locale, name])),
  });
}
