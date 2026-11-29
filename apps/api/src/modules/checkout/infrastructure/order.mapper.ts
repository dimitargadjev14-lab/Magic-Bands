import { checkoutQuoteSchema, orderReceiptSchema } from '@magic/contracts';
import type { ShopOrder } from '@prisma/client';
export function orderReceipt(row: ShopOrder) {
  const quote = checkoutQuoteSchema.parse(row.quote);
  return orderReceiptSchema.parse({
    ...quote,
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    status: row.status,
    paymentStatus: row.paymentStatus,
    shipmentStatus: row.shipmentStatus,
    paymentMethod: 'cash_on_delivery',
  });
}
