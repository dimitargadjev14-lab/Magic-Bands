import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { DatabaseService } from '../src/infrastructure/database.service';
import { bootstrap } from '../src/bootstrap';
import { OrderWorker } from '../src/modules/checkout/application/order-worker.service';
import { OrderStore } from '../src/modules/checkout/application/order.store';
import { ShippingGateway } from '../src/modules/shipping/application/shipping.gateway';
import { PrismaProductStore } from '../src/modules/product-management/infrastructure/prisma-product.store';
import { productInput } from '../../../test/fixtures/product';
import { checkoutInput } from '../../../test/fixtures/checkout';
const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
assert.equal(new URL(url).pathname, '/magic_bands_test');
assert.ok(['localhost', '127.0.0.1'].includes(new URL(url).hostname));
process.env.DATABASE_URL = url;
void test('checkout transactions prevent duplicate orders and overselling, expire once and enforce guest capabilities', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  await db.$connect();
  const app = await bootstrap(0, 'http://localhost:3100');
  app.get(OrderWorker).onModuleDestroy();
  app.get(ShippingGateway).calculate = async () => ({ mode: 'demo', shippingCents: 300 });
  const base = await app.getUrl();
  const post = (path: string, body: unknown, origin = 'http://localhost:3100') =>
    fetch(base + '/checkout/' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(body),
    });
  const store = app.get(OrderStore);
  try {
    await db.orderOutbox.deleteMany();
    await db.shopOrder.deleteMany();
    await db.checkoutQuote.deleteMany();
    await db.productVariant.deleteMany();
    await db.product.deleteMany();
    const product = await new PrismaProductStore(db).save({
      ...productInput,
      variants: productInput.variants.map((v) => ({ ...v, stock: 1 })),
    });
    const input = {
      ...checkoutInput,
      cart: { items: [{ productId: product.id, sku: 'TEST-20', quantity: 1 }] },
    };
    assert.equal((await post('quote', input, 'https://foreign.test')).status, 403);
    assert.equal((await post('quote', { ...input, priceCents: 1 })).status, 400);
    const quote = async () => {
      const r = await post('quote', input);
      assert.equal(r.status, 201);
      return r.json();
    };
    const first = await quote();
    const second = await quote();
    const a = { quoteId: first.id, key: randomUUID() },
      b = { quoteId: second.id, key: randomUUID() };
    const results = await Promise.all([post('orders', a), post('orders', a), post('orders', b)]);
    const rows = await db.shopOrder.findMany();
    assert.equal(rows.length, 1);
    const winner = rows[0];
    assert.ok(winner);
    const attempt = winner.quoteId === a.quoteId ? a : b;
    assert.equal(
      (await db.productVariant.findUniqueOrThrow({ where: { sku: 'TEST-20' } })).stock,
      0,
    );
    assert.ok(results.some((r) => r.status === 409));
    const replay = await post('orders', attempt);
    assert.equal(replay.status, 201);
    assert.equal((await replay.json()).id, winner.id);
    assert.equal(await db.orderOutbox.count(), 1);
    assert.equal((await post('receipt', { key: randomUUID() })).status, 404);
    assert.equal((await post('orders', { ...attempt, quoteId: randomUUID() })).status, 409);
    const receipt = await (await post('receipt', { key: attempt.key })).json();
    assert.equal(receipt.totalCents, 450);
    assert.equal(receipt.paymentStatus, 'unpaid');
    assert.equal(receipt.shipmentStatus, 'unprepared');
    assert.equal(
      new Date(receipt.expiresAt).getTime() - new Date(receipt.createdAt).getTime() >= 86399000,
      true,
    );
    await db.shopOrder.update({ where: { id: winner.id }, data: { expiresAt: new Date(0) } });
    await Promise.all([store.expire(), store.expire()]);
    assert.equal(
      (await db.productVariant.findUniqueOrThrow({ where: { sku: 'TEST-20' } })).stock,
      1,
    );
    assert.equal((await store.receipt(attempt.key)).status, 'expired');
    assert.equal(await db.orderOutbox.count(), 2);
    const next = await quote();
    const c = { quoteId: next.id, key: randomUUID() };
    assert.equal((await post('orders', c)).status, 201);
    await Promise.all([post('cancel', { key: c.key }), post('cancel', { key: c.key })]);
    assert.equal((await store.receipt(c.key)).status, 'cancelled');
    assert.equal(
      (await db.productVariant.findUniqueOrThrow({ where: { sku: 'TEST-20' } })).stock,
      1,
    );
    const changed = await quote();
    await db.productVariant.update({ where: { sku: 'TEST-20' }, data: { priceCents: 999 } });
    assert.equal((await post('orders', { quoteId: changed.id, key: randomUUID() })).status, 409);
    await db.checkoutQuote.update({ where: { id: changed.id }, data: { expiresAt: new Date(0) } });
    assert.equal((await post('orders', { quoteId: changed.id, key: randomUUID() })).status, 409);
    const customer = await db.customer.create({
      data: {
        email: randomUUID() + '@example.test',
        passwordHash: 'unused-test-hash',
        verifiedAt: new Date(),
      },
    });
    const token = randomBytes(32).toString('hex');
    await db.session.create({
      data: {
        tokenHash: createHash('sha256').update(token).digest('hex'),
        customerId: customer.id,
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    const authenticated = (path: string, data: unknown) =>
      fetch(base + '/checkout/' + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:3100',
          Cookie: 'magic_session=' + token,
        },
        body: JSON.stringify(data),
      });
    const authQuoteResponse = await authenticated('quote', input);
    assert.equal(authQuoteResponse.status, 201);
    const authQuote = await authQuoteResponse.json();
    const authAttempt = { quoteId: authQuote.id, key: randomUUID() };
    assert.equal((await post('orders', authAttempt)).status, 409);
    const authOrderResponse = await authenticated('orders', authAttempt);
    assert.equal(authOrderResponse.status, 201);
    const authOrder = await authOrderResponse.json();
    assert.equal(
      (await db.shopOrder.findUniqueOrThrow({ where: { id: authOrder.id } })).customerId,
      customer.id,
    );
    await db.shopOrder.update({
      where: { id: authOrder.id },
      data: { status: 'confirmed', expiresAt: new Date(0) },
    });
    await store.expire();
    assert.equal((await store.receipt(authAttempt.key)).status, 'confirmed');
    await db.customer.update({ where: { id: customer.id }, data: { disabled: true } });
    assert.equal((await authenticated('quote', input)).status, 401);
    await db.customer.delete({ where: { id: customer.id } });
    const jobs = await Promise.all([store.claimMail(), store.claimMail()]);
    const claimed = jobs.filter((j) => j !== null);
    assert.equal(new Set(claimed.map((j) => j.id)).size, claimed.length);
    for (const job of claimed) await store.finishMail(job, false);
    assert.ok((await db.orderOutbox.count({ where: { sentAt: null } })) > 0);
  } finally {
    await db.orderOutbox.deleteMany();
    await db.shopOrder.deleteMany();
    await db.checkoutQuote.deleteMany();
    await app.close();
    await db.$disconnect();
  }
});
