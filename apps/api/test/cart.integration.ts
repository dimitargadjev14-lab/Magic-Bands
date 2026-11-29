import type { ProductVariant } from '@magic/contracts';
import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { DatabaseService } from '../src/infrastructure/database.service';
import { bootstrap } from '../src/bootstrap';
import { PrismaProductStore } from '../src/modules/product-management/infrastructure/prisma-product.store';
import { productInput } from '../../../test/fixtures/product';
const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
const target = new URL(url);
assert.equal(target.pathname, '/magic_bands_test');
assert.ok(['localhost', '127.0.0.1'].includes(target.hostname));
process.env.DATABASE_URL = url;
void test('cart quotes use current database prices and stock, enforce custom rules and never reserve inventory', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  await db.$connect();
  const app = await bootstrap(0, 'http://localhost:3100');
  try {
    await db.productVariant.deleteMany();
    await db.product.deleteMany();
    const store = new PrismaProductStore(db);
    const races = await Promise.allSettled([
      store.save({ ...productInput, names: { bg: 'Първи', en: 'First' } }),
      store.save({ ...productInput, names: { bg: 'Втори', en: 'Second' } }),
    ]);
    assert.equal(races.filter((r) => r.status === 'fulfilled').length, 1);
    const conflict = races.find((r) => r.status === 'rejected');
    assert.ok(conflict);
    assert.equal(conflict.reason.getStatus(), 409);
    assert.equal(await db.product.count(), 1);
    assert.equal(await db.productVariant.count(), 1);
    await db.productVariant.deleteMany();
    await db.product.deleteMany();
    const product = await store.save(productInput);
    const custom = await store.save({
      ...productInput,
      customizable: true,
      variants: [
        {
          ...(productInput.variants[0] as ProductVariant),
          sku: 'CUSTOM-TEST',
          priceCents: 120,
          fulfillment: 'made_to_order',
          stock: null,
        },
      ],
    });
    const base = await app.getUrl();
    const quote = async (items: unknown[]) =>
      fetch(base + '/cart/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
    const item = { productId: product.id, sku: 'TEST-20', quantity: 2 };
    let response = await quote([item]);
    assert.equal(response.status, 201);
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
    assert.equal((await response.json()).subtotalCents, 300);
    assert.equal(
      (await db.productVariant.findUniqueOrThrow({ where: { sku: 'TEST-20' } })).stock,
      2,
    );
    assert.equal((await quote([{ ...item, priceCents: 1 }])).status, 400);
    assert.equal((await quote([item, item])).status, 400);
    await db.productVariant.update({
      where: { sku: 'TEST-20' },
      data: { priceCents: 175, stock: 1 },
    });
    const changed = await (await quote([item])).json();
    assert.equal(changed.valid, false);
    assert.equal(changed.lines[0].unitCents, 175);
    assert.equal(changed.lines[0].issue, 'quantity');
    const config = {
      productId: custom.id,
      sku: 'CUSTOM-TEST',
      quantity: 2,
      customization: { loops: 40, colors: ['red', 'blue'] },
    };
    assert.equal((await (await quote([config])).json()).subtotalCents, 460);
    assert.equal(
      (await quote([{ ...config, customization: { loops: 30, colors: ['red'] } }])).status,
      400,
    );
    assert.equal(
      (await (await quote([{ ...item, customization: config.customization }])).json()).lines[0]
        .issue,
      'configuration',
    );
    await db.productVariant.update({ where: { sku: 'TEST-20' }, data: { active: false } });
    assert.equal((await (await quote([item])).json()).lines[0].issue, 'unavailable');
    await store.archive(custom.id, custom.revision);
    response = await quote([config]);
    assert.equal((await response.json()).lines[0].issue, 'unavailable');
    await db.productVariant.deleteMany();
    await db.product.deleteMany();
    assert.equal((await (await quote([item])).json()).valid, false);
  } finally {
    await app.close();
    await db.$disconnect();
  }
});
