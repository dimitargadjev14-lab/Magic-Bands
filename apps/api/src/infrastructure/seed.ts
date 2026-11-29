import type { PrismaClient } from '@prisma/client';

export async function seedCatalog(database: PrismaClient, url: string) {
  const target = new URL(url);
  if (
    !['localhost', '127.0.0.1', 'postgres', 'postgres-test'].includes(target.hostname) ||
    !['/magic_bands', '/magic_bands_test'].includes(target.pathname)
  ) {
    throw new Error('Seed is restricted to local Magic Bands databases');
  }
  if (await database.product.count({ where: { legacyId: { not: null } } })) return;
  const product = {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Лилава гривна',
    priceCents: 120,
    currency: 'EUR',
    active: true,
  };
  const translations = [
    { locale: 'bg', name: product.name },
    { locale: 'en', name: 'Purple bracelet' },
  ];
  const variant = {
    sku: 'DEMO-PURPLE',
    nameBg: 'Стандартен',
    nameEn: 'Standard',
    priceCents: 120,
    fulfillment: 'stock',
    stock: 1,
    active: true,
  };
  await database.product.upsert({
    where: { id: product.id },
    create: { ...product, translations: { create: translations }, variants: { create: [variant] } },
    update: {
      ...product,
      variants: {
        updateMany: { where: {}, data: { active: false } },
        upsert: { where: { sku: variant.sku }, create: variant, update: variant },
      },
      translations: {
        upsert: translations.map((translation) => ({
          where: { productId_locale: { productId: product.id, locale: translation.locale } },
          create: translation,
          update: translation,
        })),
      },
    },
  });
}
