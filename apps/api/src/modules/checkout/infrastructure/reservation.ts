import { ConflictException } from '@nestjs/common';
import { checkoutQuoteSchema } from '@magic/contracts';
import type { CheckoutInput, CheckoutQuote } from '@magic/contracts';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { quoteCart } from '../../cart/domain/quote-cart';
import {
  mapManagedProduct,
  productRelations,
} from '../../product-management/infrastructure/managed-product.mapper';
export const reservedSchema = z.array(
  z.object({ sku: z.string(), productId: z.string(), quantity: z.number().int().positive() }),
);
export async function reserve(
  tx: Prisma.TransactionClient,
  input: CheckoutInput,
  expected: CheckoutQuote,
) {
  const ids = [...new Set(input.cart.items.map((item) => item.productId))].sort();
  // Lock products in a stable order; revision bumps invalidate already-open admin stock forms.
  for (const id of ids)
    await tx.product.updateMany({ where: { id }, data: { revision: { increment: 1 } } });
  const products = (
    await tx.product.findMany({ where: { id: { in: ids } }, include: productRelations })
  ).map(mapManagedProduct);
  const cart = quoteCart(input.cart.items, products);
  const quoted = checkoutQuoteSchema.parse(expected);
  if (
    !cart.valid ||
    cart.subtotalCents !== quoted.subtotalCents ||
    cart.lines.some((line, i) => line.unitCents !== quoted.lines[i]?.unitCents)
  )
    throw new ConflictException('CART_CHANGED');
  const reserved: z.infer<typeof reservedSchema> = [];
  for (const product of products) {
    for (const variant of product.variants) {
      const quantity = input.cart.items
        .filter((item) => item.sku === variant.sku)
        .reduce((sum, item) => sum + item.quantity, 0);
      if (!quantity || variant.fulfillment !== 'stock') continue;
      const updated = await tx.productVariant.updateMany({
        where: { sku: variant.sku, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      });
      if (updated.count !== 1) throw new ConflictException('CART_CHANGED');
      reserved.push({ sku: variant.sku, productId: product.id, quantity });
    }
  }
  return reserved;
}
export async function release(tx: Prisma.TransactionClient, reserved: unknown) {
  for (const item of reservedSchema
    .parse(reserved)
    .sort((a, b) => a.productId.localeCompare(b.productId))) {
    await tx.product.updateMany({
      where: { id: item.productId },
      data: { revision: { increment: 1 } },
    });
    await tx.productVariant.updateMany({
      where: { sku: item.sku, productId: item.productId, stock: { not: null } },
      data: { stock: { increment: item.quantity } },
    });
  }
}
