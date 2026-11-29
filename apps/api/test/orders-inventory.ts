import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { DatabaseService } from '../src/infrastructure/database.service';
export async function checkOrderInventory(
  db: DatabaseService,
  orders: string[],
  stockProduct: string,
  cookie: string,
  request: (path: string, cookie: string, body: unknown) => Promise<Response>,
) {
  const cancelId = orders[2],
    returnId = orders[3];
  assert.ok(cancelId);
  assert.ok(returnId);
  await db.product.create({
    data: {
      id: stockProduct,
      name: 'Inventory test',
      priceCents: 150,
      variants: {
        create: {
          sku: stockProduct,
          nameBg: 'Тест',
          nameEn: 'Test',
          fulfillment: 'stock',
          priceCents: 150,
          stock: 0,
        },
      },
    },
  });
  const reserved = [{ sku: stockProduct, productId: stockProduct, quantity: 1 }];
  await db.shopOrder.update({ where: { id: cancelId }, data: { reserved } });
  await db.shopOrder.update({ where: { id: returnId }, data: { reserved, status: 'delivered' } });
  const cancellation = {
    key: randomUUID(),
    revision: 0,
    action: 'cancel',
    note: 'Cancel requested',
  };
  const cancellations = await Promise.all([
    request('/admin/orders/' + cancelId, cookie, cancellation),
    request('/admin/orders/' + cancelId, cookie, { ...cancellation, key: randomUUID() }),
  ]);
  assert.deepEqual(cancellations.map((r) => r.status).sort(), [201, 409]);
  assert.equal(
    (await db.productVariant.findUniqueOrThrow({ where: { sku: stockProduct } })).stock,
    1,
  );
  const returned = {
    key: randomUUID(),
    revision: 0,
    action: 'return',
    note: 'Inspected goods',
    restock: true,
  };
  assert.equal((await request('/admin/orders/' + returnId, cookie, returned)).status, 201);
  assert.equal((await request('/admin/orders/' + returnId, cookie, returned)).status, 201);
  assert.equal(
    (await db.productVariant.findUniqueOrThrow({ where: { sku: stockProduct } })).stock,
    2,
  );
}
