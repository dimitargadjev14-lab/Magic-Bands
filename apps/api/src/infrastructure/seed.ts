import type { PrismaClient } from '@prisma/client';

export async function seedCatalog(database: PrismaClient, url: string) {
  const target = new URL(url);
  if (
    !['localhost', '127.0.0.1', 'postgres', 'postgres-test'].includes(target.hostname) ||
    !['/magic_bands', '/magic_bands_test'].includes(target.pathname)
  ) {
    throw new Error('Seed is restricted to local Magic Bands databases');
  }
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
  await database.product.upsert({
    where: { id: product.id },
    create: { ...product, translations: { create: translations } },
    update: {
      ...product,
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
