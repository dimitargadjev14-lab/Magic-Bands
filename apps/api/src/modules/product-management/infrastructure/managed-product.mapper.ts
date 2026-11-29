import { managedProductSchema } from '@magic/contracts';
import type { Prisma } from '@prisma/client';
export const productRelations = {
  translations: true,
  variants: { where: { active: true }, orderBy: { sku: 'asc' as const } },
};
type Record = Prisma.ProductGetPayload<{ include: typeof productRelations }>;
export function mapManagedProduct(row: Record) {
  const bg = row.translations.find((t) => t.locale === 'bg');
  const en = row.translations.find((t) => t.locale === 'en');
  return managedProductSchema.parse({
    id: row.id,
    revision: row.revision,
    legacyId: row.legacyId,
    names: { bg: bg?.name ?? row.name, en: en?.name ?? row.name },
    descriptions: { bg: bg?.description ?? '', en: en?.description ?? '' },
    category: { bg: row.categoryBg, en: row.categoryEn },
    images: row.images,
    active: row.active,
    customizable: row.customizable,
    variants: row.variants.map((v) => ({
      sku: v.sku,
      names: { bg: v.nameBg, en: v.nameEn },
      priceCents: v.priceCents,
      fulfillment: v.fulfillment,
      stock: v.stock,
    })),
  });
}
