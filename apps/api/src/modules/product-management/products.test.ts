import 'reflect-metadata';
import { Prisma } from '@prisma/client';
import { ProductAdminController } from './api/product-admin.controller';
import { ProductDetailController } from './api/product-detail.controller';
import { ProductService } from './application/product.service';
import { ProductStore } from './application/product.store';
import { PrismaProductStore } from './infrastructure/prisma-product.store';
import { mapManagedProduct } from './infrastructure/managed-product.mapper';
import { DatabaseService } from '../../infrastructure/database.service';
import {
  managedProduct,
  productInput,
  productId,
  productRecord,
  imageId,
} from '../../../../../test/fixtures/product';
import { productInputSchema, variantInputSchema } from '@magic/contracts';
class Store extends ProductStore {
  list = jest.fn().mockResolvedValue([managedProduct]);
  detail = jest.fn().mockResolvedValue(managedProduct);
  save = jest.fn().mockResolvedValue(managedProduct);
  archive = jest.fn().mockResolvedValue(undefined);
}
test('strict product contracts enforce prices, inventory, SKU uniqueness and publication requirements', () => {
  const variant = productInput.variants[0];
  expect(productInputSchema.parse(productInput)).toEqual(productInput);
  expect(
    variantInputSchema.parse({
      ...variant,
      sku: 'test-20',
      fulfillment: 'made_to_order',
      stock: null,
    }).sku,
  ).toBe('TEST-20');
  for (const value of [
    { ...productInput, role: 'superadmin' },
    { ...productInput, images: [imageId, imageId] },
    { ...productInput, variants: [] },
    { ...productInput, variants: [variant, variant] },
    { ...productInput, variants: [{ ...variant, stock: null }] },
    { ...productInput, variants: [{ ...variant, priceCents: null }] },
    { ...productInput, variants: [{ ...variant, fulfillment: 'unspecified', stock: null }] },
  ])
    expect(productInputSchema.safeParse(value).success).toBe(false);
  expect(
    productInputSchema.safeParse({
      ...productInput,
      active: false,
      variants: [{ ...variant, fulfillment: 'unspecified', priceCents: null, stock: null }],
    }).success,
  ).toBe(true);
});
test('controllers validate input and use cases delegate create/update/detail/archive', async () => {
  const store = new Store();
  const service = new ProductService(store);
  const controller = new ProductAdminController(service);
  await expect(controller.list()).resolves.toEqual([managedProduct]);
  await expect(controller.create(productInput)).resolves.toEqual(managedProduct);
  await controller.update(productId, { product: productInput, revision: 0 });
  expect(store.save).toHaveBeenLastCalledWith(productInput, { id: productId, revision: 0 });
  expect(() => controller.create({})).toThrow();
  expect(() => controller.update(productId, {})).toThrow();
  await expect(controller.archive(productId, {})).rejects.toThrow();
  await expect(controller.archive(productId, { revision: 0 })).resolves.toEqual({ ok: true });
  await expect(new ProductDetailController(service).detail(productId)).resolves.toEqual(
    managedProduct,
  );
  expect(Reflect.getMetadata('permission', controller.create)).toBe('catalog:manage');
});
function setup() {
  const db = new DatabaseService();
  const tx = {
    product: {
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: jest.fn().mockResolvedValue(productRecord),
    },
    productMedia: { count: jest.fn().mockResolvedValue(0) },
    productTranslation: { upsert: jest.fn() },
    productVariant: {
      updateMany: jest.fn(),
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  jest
    .spyOn(db, '$transaction')
    .mockImplementation((async (work: (tx: unknown) => unknown) => work(tx)) as never);
  return { db, tx, store: new PrismaProductStore(db) };
}
test('persistence creates bilingual variants, retains removed variants and rejects conflicting or stale writes', async () => {
  const { db, tx, store } = setup();
  const find = jest.spyOn(db.product, 'findMany').mockResolvedValue([productRecord]);
  expect(await store.list()).toEqual([managedProduct]);
  expect(find).toHaveBeenCalledWith(expect.objectContaining({ take: 500 }));
  const detail = jest.spyOn(db.product, 'findFirst').mockResolvedValue(productRecord);
  expect(await store.detail(productId)).toEqual(managedProduct);
  detail.mockResolvedValue(null);
  await expect(store.detail(productId)).rejects.toThrow();
  expect(await store.save(productInput, undefined, 'legacy-1')).toEqual(managedProduct);
  expect(tx.product.create).toHaveBeenCalledWith({
    data: expect.objectContaining({ legacyId: 'legacy-1', priceCents: 150 }),
  });
  expect(tx.productTranslation.upsert).toHaveBeenCalledTimes(2);
  expect(tx.productVariant.updateMany).toHaveBeenCalledWith({
    where: { productId: expect.any(String) },
    data: { active: false },
  });
  tx.productVariant.findUnique.mockResolvedValue({ productId });
  await store.save(productInput, { id: productId, revision: 0 });
  expect(tx.product.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: productId, revision: 0 } }),
  );
  tx.product.updateMany.mockResolvedValueOnce({ count: 0 });
  await expect(store.save(productInput, { id: productId, revision: 0 })).rejects.toThrow(
    'STALE_PRODUCT',
  );
  tx.productVariant.findUnique.mockResolvedValueOnce({ productId: imageId });
  await expect(store.save(productInput)).rejects.toThrow('SKU_IN_USE');
  await expect(store.save({ ...productInput, images: [imageId] })).rejects.toThrow('UNKNOWN_IMAGE');
  tx.productVariant.findUnique.mockResolvedValue(null);
  await store.save({
    ...productInput,
    active: false,
    variants: [
      {
        ...productInput.variants[0],
        sku: 'DRAFT',
        names: { bg: 'Б', en: 'B' },
        fulfillment: 'unspecified',
        priceCents: null,
        stock: null,
      },
    ],
  });
  expect(tx.product.create).toHaveBeenLastCalledWith({
    data: expect.objectContaining({ priceCents: 0 }),
  });
  const update = jest
    .spyOn(db.product, 'updateMany')
    .mockResolvedValueOnce({ count: 1 })
    .mockResolvedValueOnce({ count: 0 });
  await store.archive(productId, 0);
  await expect(store.archive(productId, 0)).rejects.toThrow('STALE_PRODUCT');
  expect(update).toHaveBeenCalledWith({
    where: { id: productId, revision: 0 },
    data: { active: false, revision: { increment: 1 } },
  });
});
test('database uniqueness races are translated while other database failures are preserved', async () => {
  const { db, store } = setup();
  for (const code of ['P2002', 'P2025']) {
    jest
      .spyOn(db, '$transaction')
      .mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('db', { code, clientVersion: '6' }),
      );
    await expect(store.save(productInput)).rejects.toThrow(code === 'P2002' ? 'SKU_IN_USE' : 'db');
  }
});
test('missing legacy translations fall back to original text without inventing descriptions', () => {
  expect(mapManagedProduct({ ...productRecord, translations: [] }).names).toEqual({
    bg: productRecord.name,
    en: productRecord.name,
  });
  expect(mapManagedProduct({ ...productRecord, translations: [] }).descriptions).toEqual({
    bg: '',
    en: '',
  });
});
test('customizable catalog starting price comes from pricing policy and old callers default to standard products', async () => {
  const { store, tx } = setup();
  await store.save({ ...productInput, customizable: undefined });
  expect(tx.product.create).toHaveBeenLastCalledWith({
    data: expect.objectContaining({ customizable: false, priceCents: 150 }),
  });
  await store.save({ ...productInput, customizable: true });
  expect(tx.product.create).toHaveBeenLastCalledWith({
    data: expect.objectContaining({ customizable: true, priceCents: 120 }),
  });
});
