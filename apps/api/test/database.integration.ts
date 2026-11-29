import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { DatabaseService } from '../src/infrastructure/database.service';
import { seedCatalog } from '../src/infrastructure/seed';
import { bootstrap } from '../src/bootstrap';

const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
const target = new URL(url);
assert.equal(target.pathname, '/magic_bands_test');
assert.ok(['127.0.0.1', 'localhost'].includes(target.hostname));
process.env.DATABASE_URL = url;

void test('migrations, repeatable seed, constraints, transaction rollback and real HTTP catalog', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  await db.$connect();
  try {
    await db.productVariant.deleteMany();
    await db.product.deleteMany();
    await seedCatalog(db, url);
    await seedCatalog(db, url);
    assert.equal(await db.product.count(), 1);
    await assert.rejects(
      db.product.create({
        data: { id: '00000000-0000-4000-8000-000000000002', name: 'Invalid', priceCents: -1 },
      }),
    );
    await assert.rejects(
      db.product.create({
        data: {
          id: '00000000-0000-4000-8000-000000000002',
          name: 'Invalid',
          priceCents: 1,
          currency: 'USD',
        },
      }),
    );
    await assert.rejects(
      db.$transaction(async (tx) => {
        await tx.productVariant.deleteMany();
        await tx.product.deleteMany();
        throw new Error('rollback');
      }),
    );
    assert.equal(await db.product.count(), 1);
    await db.product.create({
      data: {
        id: '00000000-0000-4000-8000-000000000002',
        name: 'Hidden',
        priceCents: 100,
        active: false,
      },
    });
    const app = await bootstrap(0, 'http://localhost:3100');
    try {
      const response = await fetch(`${await app.getUrl()}/products`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), [
        {
          id: '00000000-0000-4000-8000-000000000001',
          name: 'Лилава гривна',
          priceCents: 120,
          currency: 'EUR',
          imageId: null,
          category: { bg: 'Гривни', en: 'Bracelets' },
          translations: { bg: 'Лилава гривна', en: 'Purple bracelet' },
        },
      ]);
    } finally {
      await app.close();
    }
  } finally {
    await db.$disconnect();
  }
});
