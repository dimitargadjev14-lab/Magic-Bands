import { checkOrderInventory } from './orders-inventory';
import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { DatabaseService } from '../src/infrastructure/database.service';
import { bootstrap } from '../src/bootstrap';
import { OrderWorker } from '../src/modules/checkout/application/order-worker.service';
import { tokenDigest } from '../src/modules/identity/application/session-token';
import { orderRow } from '../../../test/fixtures/checkout';
import { EcontClient } from '../src/modules/shipping/infrastructure/econt-client';
const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
assert.equal(new URL(url).pathname, '/magic_bands_test');
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
process.env.DATABASE_URL = url;
void test('orders enforce roles and ownership, serialize actions, recover ambiguous shipments and audit COD', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  await db.$connect();
  const app = await bootstrap(0, 'http://localhost:3100');
  app.get(OrderWorker).onModuleDestroy();
  const base = await app.getUrl();
  const stockProduct = randomUUID();
  const customers: string[] = [],
    orders: string[] = [];
  const create = EcontClient.prototype.create,
    read = EcontClient.prototype.read,
    cancel = EcontClient.prototype.cancel;
  let labelCalls = 0;
  EcontClient.prototype.create = async () => {
    labelCalls++;
    throw new Error('timeout after provider accepted');
  };
  EcontClient.prototype.read = async (_method, _payload, schema) =>
    schema.parse({
      shipmentStatuses: [
        {
          status: {
            shipmentNumber: '123456789',
            shortDeliveryStatus: 'Доставена',
            shortDeliveryStatusEn: 'Delivered',
          },
        },
      ],
    });
  async function session(role: 'customer' | 'admin') {
    const customer = await db.customer.create({
      data: {
        email: randomUUID() + '@example.test',
        passwordHash: 'unused',
        verifiedAt: new Date(),
        role,
      },
    });
    customers.push(customer.id);
    const token = randomBytes(32).toString('hex');
    await db.session.create({
      data: {
        tokenHash: tokenDigest(token),
        customerId: customer.id,
        expiresAt: new Date(Date.now() + 600000),
      },
    });
    return { id: customer.id, cookie: `magic_session=${token}` };
  }
  const request = (path: string, cookie = '', body?: unknown, origin = 'http://localhost:3100') =>
    fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { Cookie: cookie, Origin: origin, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  try {
    const owner = await session('customer'),
      other = await session('customer'),
      admin = await session('admin');
    for (let i = 0; i < 12; i++) {
      const id = randomUUID();
      orders.push(id);
      await db.shopOrder.create({
        data: {
          ...orderRow,
          number: undefined,
          id,
          quoteId: randomUUID(),
          accessHash: tokenDigest(randomUUID()),
          customerId: owner.id,
          reserved: [],
          tracking: undefined,
          input: {
            ...orderRow.input,
            contact: { ...orderRow.input.contact, email: owner.id + '@example.test' },
          },
        },
      });
    }
    const id = orders[0];
    assert.ok(id);
    assert.equal((await request('/admin/orders')).status, 401);
    assert.equal((await request('/admin/orders', owner.cookie)).status, 403);
    assert.equal((await request('/orders/' + id, other.cookie)).status, 404);
    assert.equal((await request('/orders/' + id, owner.cookie)).status, 200);
    const own = await (await request('/orders?size=10', owner.cookie)).json();
    assert.equal(own.total, 12);
    assert.equal(own.items.length, 10);
    const second = await (await request('/orders?size=10&page=2', owner.cookie)).json();
    assert.equal(second.items.length, 2);
    assert.ok(
      !own.items.some((a: { id: string }) =>
        second.items.some((b: { id: string }) => a.id === b.id),
      ),
    );
    assert.deepEqual((await (await request('/orders', other.cookie)).json()).items, []);
    assert.equal((await request('/admin/orders?filter=admin', admin.cookie)).status, 400);
    assert.equal(
      (
        await request(
          '/admin/orders/' + id,
          admin.cookie,
          { key: randomUUID(), revision: 0, action: 'confirm', note: 'Checked' },
          'https://foreign.test',
        )
      ).status,
      403,
    );
    const detail = async () => (await request('/admin/orders/' + id, admin.cookie)).json();
    const change = async (action: string, extra = {}) => {
      const current = await detail();
      const command = {
        key: randomUUID(),
        revision: current.revision,
        action,
        note: 'Verified document 001',
        ...extra,
      };
      return { command, response: await request('/admin/orders/' + id, admin.cookie, command) };
    };
    const confirm = { key: randomUUID(), revision: 0, action: 'confirm', note: 'Checked' };
    const concurrent = await Promise.all([
      request('/admin/orders/' + id, admin.cookie, confirm),
      request('/admin/orders/' + id, admin.cookie, confirm),
    ]);
    assert.deepEqual(
      concurrent.map((r) => r.status),
      [201, 201],
    );
    assert.equal(await db.orderAudit.count({ where: { orderId: id } }), 1);
    assert.equal(await db.orderOutbox.count({ where: { orderId: id } }), 1);
    assert.equal(
      (await request('/admin/orders/' + id, admin.cookie, { ...confirm, note: 'changed' })).status,
      409,
    );
    assert.equal((await change('ship')).response.status, 409);
    assert.equal((await change('prepare')).response.status, 201);
    const label = await change('label');
    assert.equal(label.response.status, 500);
    assert.equal((await detail()).receipt.shipmentStatus, 'uncertain');
    assert.equal((await request('/admin/orders/' + id, admin.cookie, label.command)).status, 201);
    assert.equal(labelCalls, 1);
    assert.equal((await change('label')).response.status, 409);
    assert.equal(labelCalls, 1);
    assert.equal((await change('cancel')).response.status, 409);
    assert.equal((await change('reconcile', { shipmentNumber: '123456789' })).response.status, 201);
    assert.equal((await change('ship')).response.status, 201);
    assert.equal((await change('deliver')).response.status, 201);
    const paid = await change('paid');
    assert.equal(paid.response.status, 201);
    assert.equal((await request('/admin/orders/' + id, admin.cookie, paid.command)).status, 201);
    assert.equal((await change('paid')).response.status, 409);
    assert.equal((await change('return')).response.status, 201);
    assert.equal((await change('refund')).response.status, 201);
    assert.equal((await change('refund')).response.status, 409);
    assert.equal((await change('track')).response.status, 201);
    const result = await detail();
    assert.equal(result.receipt.paymentStatus, 'refunded');
    assert.equal(result.tracking.en, 'Delivered');
    assert.equal(result.history.length, 10);
    assert.ok(result.history.every((entry: { actorId: string }) => entry.actorId === admin.id));
    const customer = await (await request('/orders/' + id, owner.cookie)).json();
    assert.deepEqual(customer.history, []);
    assert.equal(customer.receipt.status, 'returned');
    assert.equal(JSON.stringify(customer).includes('accessHash'), false);
    await checkOrderInventory(db, orders, stockProduct, admin.cookie, request);
    const cancelling = orders[2];
    assert.ok(cancelling);
    await db.shopOrder.update({
      where: { id: cancelling },
      data: {
        status: 'preparing',
        shipmentStatus: 'ready',
        shipmentNumber: '123456789',
      },
    });
    let cancellationCalls = 0;
    EcontClient.prototype.cancel = async () => {
      cancellationCalls++;
      throw new Error('lost carrier response');
    };
    const cancelCommand = {
      key: randomUUID(),
      revision: 0,
      action: 'cancel',
      note: 'Customer cancellation',
    };
    assert.equal((await request('/orders/' + cancelling, other.cookie, cancelCommand)).status, 404);
    assert.equal(cancellationCalls, 0);
    assert.equal((await request('/orders/' + cancelling, owner.cookie, cancelCommand)).status, 500);
    assert.equal((await request('/orders/' + cancelling, owner.cookie, cancelCommand)).status, 409);
    assert.equal(
      (
        await request('/orders/' + cancelling, owner.cookie, {
          ...cancelCommand,
          key: randomUUID(),
          revision: 1,
        })
      ).status,
      409,
    );
    assert.equal(cancellationCalls, 1);
    const uncertain = await db.shopOrder.findUniqueOrThrow({ where: { id: cancelling } });
    assert.equal(uncertain.status, 'preparing');
    assert.equal(uncertain.shipmentStatus, 'uncertain');
    assert.equal(await db.orderOutbox.count({ where: { orderId: cancelling } }), 0);
    assert.equal(await db.orderAudit.count({ where: { orderId: cancelling } }), 1);
    const expired = orders[1];
    assert.ok(expired);
    await db.shopOrder.update({ where: { id: expired }, data: { expiresAt: new Date(0) } });
    assert.equal(
      (await request('/admin/orders/' + expired, admin.cookie, { ...confirm, key: randomUUID() }))
        .status,
      409,
    );
  } finally {
    EcontClient.prototype.create = create;
    EcontClient.prototype.read = read;
    EcontClient.prototype.cancel = cancel;
    await db.orderAudit.deleteMany({ where: { orderId: { in: orders } } });
    await db.orderOutbox.deleteMany({ where: { orderId: { in: orders } } });
    await db.shopOrder.deleteMany({ where: { id: { in: orders } } });
    await db.productVariant.deleteMany({ where: { productId: stockProduct } });
    await db.product.deleteMany({ where: { id: stockProduct } });
    await db.customer.deleteMany({ where: { id: { in: customers } } });
    await app.close();
    await db.$disconnect();
  }
});
