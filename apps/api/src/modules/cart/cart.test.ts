import type { ProductVariant } from '@magic/contracts';
import 'reflect-metadata';
import {
  cartItemKey,
  cartRequestSchema,
  customizationSchema,
  productInputSchema,
} from '@magic/contracts';
import type { CartItem, ManagedProduct } from '@magic/contracts';
import {
  managedProduct,
  productInput,
  productId,
  productRecord,
} from '../../../../../test/fixtures/product';
import { quoteCart, quoteLine } from './domain/quote-cart';
import { CartStore } from './application/cart.store';
import { QuoteCartService } from './application/quote-cart.service';
import { CartController } from './api/cart.controller';
import { PrismaCartStore } from './infrastructure/prisma-cart.store';
import { DatabaseService } from '../../infrastructure/database.service';
import { CartModule } from './cart.module';
const item: CartItem = { productId, sku: 'TEST-20', quantity: 1 };
const custom: CartItem = { ...item, customization: { loops: 20, colors: ['red', 'blue'] } };
const model: ManagedProduct = {
  ...managedProduct,
  customizable: true,
  variants: [
    { ...(productInput.variants[0] as ProductVariant), fulfillment: 'made_to_order', stock: null },
  ],
};
test('contracts reject forged prices, invalid sizes/colours, duplicate lines and quantities', () => {
  expect(cartRequestSchema.parse({ items: [item, custom] }).items).toHaveLength(2);
  for (const value of [
    { ...item, unitCents: 1 },
    { ...item, quantity: 0 },
    { ...item, quantity: 1.5 },
    { ...item, quantity: 100 },
    { ...item, sku: 'bad!' },
  ])
    expect(cartRequestSchema.safeParse({ items: [value] }).success).toBe(false);
  expect(cartRequestSchema.safeParse({ items: [item, item] }).success).toBe(false);
  expect(cartRequestSchema.safeParse({ items: Array(51).fill(item) }).success).toBe(false);
  for (const config of [
    { loops: 30, colors: ['red'] },
    { loops: 20, colors: [] },
    { loops: 20, colors: ['red', 'red'] },
    { loops: 40, colors: ['unknown'] },
  ])
    expect(customizationSchema.safeParse(config).success).toBe(false);
  expect(cartItemKey(custom)).toBe(
    cartItemKey({ ...custom, customization: { loops: 20, colors: ['blue', 'red'] } }),
  );
  expect(productInputSchema.safeParse({ ...productInput, customizable: true }).success).toBe(false);
  expect(
    productInputSchema.safeParse({ ...productInput, customizable: true, variants: model.variants })
      .success,
  ).toBe(true);
  expect(
    productInputSchema.safeParse({ ...productInput, active: false, customizable: true }).success,
  ).toBe(true);
});
test('server computes integer prices and catches removed products, variants, stock and configurations', () => {
  expect(quoteCart([item], [managedProduct])).toMatchObject({ subtotalCents: 150, valid: true });
  expect(quoteCart([], [])).toMatchObject({ subtotalCents: 0, valid: false });
  expect(quoteCart([item], [])).toMatchObject({ valid: false, lines: [{ issue: 'unavailable' }] });
  expect(quoteLine(custom, model)).toMatchObject({ unitCents: 140, available: 99, issue: null });
  expect(
    quoteLine({ ...custom, customization: { loops: 40, colors: ['red'] } }, model).unitCents,
  ).toBe(190);
  expect(quoteLine({ ...item, quantity: 3 }, managedProduct).issue).toBe('quantity');
  expect(
    quoteLine(item, {
      ...managedProduct,
      variants: [{ ...(model.variants[0] as ProductVariant), fulfillment: 'stock' }],
    }).available,
  ).toBe(0);
  for (const product of [
    undefined,
    { ...managedProduct, active: false },
    { ...managedProduct, variants: [] },
    {
      ...managedProduct,
      variants: [{ ...(model.variants[0] as ProductVariant), priceCents: null }],
    },
    {
      ...managedProduct,
      variants: [{ ...(model.variants[0] as ProductVariant), fulfillment: 'unspecified' as const }],
    },
  ])
    expect(quoteLine(item, product).issue).toBe('unavailable');
  expect(quoteLine(custom, managedProduct).issue).toBe('configuration');
  expect(quoteLine(item, model).issue).toBe('configuration');
  expect(quoteLine(custom, { ...managedProduct, customizable: true }).issue).toBe('configuration');
  expect(quoteCart([item], [{ ...managedProduct, id: 'other' }, managedProduct]).valid).toBe(true);
});
test('controller validates, use case loads bounded public products and Prisma adapter maps active variants', async () => {
  class Store extends CartStore {
    products = jest.fn().mockResolvedValue([managedProduct]);
  }
  const store = new Store();
  const service = new QuoteCartService(store);
  const controller = new CartController(service);
  expect(() => controller.quote({ items: [{ ...item, price: 0 }] })).toThrow('INVALID_CART');
  await expect(controller.quote({ items: [item] })).resolves.toMatchObject({ valid: true });
  expect(store.products).toHaveBeenCalledWith([productId]);
  const db = new DatabaseService();
  const read = jest.spyOn(db.product, 'findMany').mockResolvedValue([productRecord]);
  await expect(new PrismaCartStore(db).products([productId])).resolves.toEqual([managedProduct]);
  expect(read).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: { in: [productId] }, active: true } }),
  );
  expect(Reflect.getMetadata('controllers', CartModule)).toContain(CartController);
});
