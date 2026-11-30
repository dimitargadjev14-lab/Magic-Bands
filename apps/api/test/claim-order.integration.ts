import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../src/infrastructure/database.service';
import { PrismaClaimOrderStore } from '../src/modules/checkout/infrastructure/prisma-claim-order.store';
import { bootstrap } from '../src/bootstrap';
import { tokenDigest } from '../src/modules/identity/application/session-token';
import { orderRow } from '../../../test/fixtures/checkout';
const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
const target = new URL(url);
assert.equal(target.pathname, '/magic_bands_test');
assert.ok(['localhost', '127.0.0.1'].includes(target.hostname));
process.env.DATABASE_URL = url;
process.env.WEB_ORIGIN = 'http://localhost:3100';
void test('number uniqueness and concurrent guest claims preserve ownership and create one audit without changing inventory or money', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  const app = await bootstrap(0, 'http://localhost:3100');
  assert.equal(
    (await fetch((await app.getUrl()) + '/__test/reset', { method: 'POST' })).status,
    404,
  );
  const key = randomUUID();
  const email = key + '@example.test';
  const customer = await db.customer.create({
    data: { email, passwordHash: 'test-only', verifiedAt: new Date() },
  });
  const profile = { id: customer.id, email, role: 'customer' as const, locale: 'bg' as const };
  const row = await db.shopOrder.create({
    data: {
      ...orderRow,
      number: undefined,
      id: randomUUID(),
      quoteId: randomUUID(),
      accessHash: tokenDigest(key),
      tracking: undefined,
      input: { ...orderRow.input, contact: { ...orderRow.input.contact, email } },
    },
  });
  try {
    const store = new PrismaClaimOrderStore(db);
    const before = await db.productVariant.findMany();
    const counts = await db.orderOutbox.count();
    await assert.rejects(store.claim(key, { ...profile, email: 'wrong@example.test' }));
    await assert.rejects(store.claim(randomUUID(), profile));
    const results = await Promise.all([store.claim(key, profile), store.claim(key, profile)]);
    assert.equal(results[0].publicNumber, results[1].publicNumber);
    assert.match(results[0].publicNumber, /^MB-[0-9]{6,10}$/);
    assert.equal(await db.orderAudit.count({ where: { orderId: row.id, action: 'claim' } }), 1);
    const after = await db.shopOrder.findUniqueOrThrow({ where: { id: row.id } });
    assert.equal(after.customerId, customer.id);
    assert.deepEqual(after.quote, row.quote);
    assert.deepEqual(after.reserved, row.reserved);
    assert.deepEqual(await db.productVariant.findMany(), before);
    assert.equal(await db.orderOutbox.count(), counts);
    await assert.rejects(store.claim(key, { ...profile, id: randomUUID() }));
    await assert.rejects(
      db.shopOrder.create({
        data: {
          ...row,
          id: randomUUID(),
          quoteId: randomUUID(),
          accessHash: tokenDigest(randomUUID()),
          input: orderRow.input,
          quote: orderRow.quote,
          reserved: [],
          tracking: undefined,
        },
      }),
    );
    const token = 'a'.repeat(64);
    await db.session.deleteMany({ where: { tokenHash: tokenDigest(token) } });
    await db.session.create({
      data: {
        tokenHash: tokenDigest(token),
        customerId: customer.id,
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    await db.customer.update({ where: { id: customer.id }, data: { verifiedAt: null } });
    const response = await fetch((await app.getUrl()) + '/checkout/claim', {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:3100',
        Cookie: 'magic_session=' + token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ key }),
    });
    assert.equal(response.status, 401);
  } finally {
    await db.orderAudit.deleteMany({ where: { orderId: row.id } });
    await db.shopOrder.delete({ where: { id: row.id } });
    await db.customer.delete({ where: { id: customer.id } });
    await app.close();
    await db.$disconnect();
  }
});
