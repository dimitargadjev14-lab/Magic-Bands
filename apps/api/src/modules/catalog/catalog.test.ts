import 'reflect-metadata';
import { CatalogController } from './api/catalog.controller';
import { ListProductsService } from './application/list-products.service';
import { CatalogStore } from './application/catalog.store';
import { PrismaCatalogStore } from './infrastructure/prisma-catalog.store';
import { DatabaseService } from '../../infrastructure/database.service';

const product = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Гривна',
  priceCents: 120,
  currency: 'EUR',
};
test('controller and use case delegate without changing data', async () => {
  class MemoryStore extends CatalogStore {
    list = jest.fn().mockResolvedValue([product]);
  }
  const store = new MemoryStore();
  const controller = new CatalogController(new ListProductsService(store));
  await expect(controller.list()).resolves.toEqual([product]);
  store.list.mockRejectedValueOnce(new Error('database unavailable'));
  await expect(controller.list()).rejects.toThrow('database unavailable');
});
test('Prisma store filters active products and validates persistence output', async () => {
  const database = new DatabaseService();
  const records = [
    { ...product, active: true, translations: [{ locale: 'en', name: 'Bracelet' }] },
  ];
  const find = jest.spyOn(database.product, 'findMany').mockResolvedValue(records as never);
  const store = new PrismaCatalogStore(database);
  await expect(store.list()).resolves.toEqual([{ ...product, translations: { en: 'Bracelet' } }]);
  expect(find).toHaveBeenCalledWith({
    where: { active: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      priceCents: true,
      currency: true,
      images: true,
      categoryBg: true,
      categoryEn: true,
      translations: { select: { locale: true, name: true } },
    },
  });
  find.mockResolvedValueOnce([]);
  await expect(store.list()).resolves.toEqual([]);
  find.mockRejectedValueOnce(new Error('offline'));
  await expect(store.list()).rejects.toThrow('offline');
});

import { mapProduct } from './infrastructure/product.mapper';
test('catalog mapper includes safe category and optional cover image', () => {
  const record = {
    ...product,
    translations: [],
    categoryBg: 'Гривни',
    categoryEn: 'Bracelets',
    images: [product.id],
  };
  expect(mapProduct(record)).toMatchObject({
    imageId: product.id,
    category: { bg: 'Гривни', en: 'Bracelets' },
  });
  expect(mapProduct({ ...record, images: [] }).imageId).toBeNull();
});
