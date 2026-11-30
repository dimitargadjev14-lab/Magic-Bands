import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { DatabaseService } from '../src/infrastructure/database.service';
import { importCustomers } from '../src/infrastructure/legacy/import-customers';
import { PrismaSessionStore } from '../src/modules/identity/infrastructure/prisma-session.store';
import { ScryptPasswordCodec } from '../src/modules/identity/infrastructure/password-codec';
const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
const target = new URL(url);
assert.equal(target.pathname, '/magic_bands_test');
assert.ok(['localhost', '127.0.0.1'].includes(target.hostname));
process.env.DATABASE_URL = url;
void test('legacy customer import is atomic, idempotent, preserves native roles and supports a verified password reset without importing orders', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  const prefix = 'legacy-import-' + Date.now();
  const now = new Date();
  const users = [true, false, true].map((emailVerified, index) => ({
    localId: prefix + '-' + index,
    email: prefix + '-' + index + '@example.test',
    emailVerified,
    disabled: false,
    createdAt: '1600000000000',
  }));
  const [first, second, third] = users;
  assert.ok(first && second && third);
  try {
    await db.customer.create({
      data: {
        email: third.email,
        passwordHash: 'native-hash',
        role: 'superadmin',
        verifiedAt: now,
      },
    });
    const orders = await db.shopOrder.count();
    const outbox = await db.orderOutbox.count();
    assert.equal((await importCustomers(db, users, false, now)).planned, 2);
    assert.equal(
      await db.customer.count({ where: { legacyFirebaseUid: { startsWith: prefix } } }),
      0,
    );
    const result = await importCustomers(db, users, true, now);
    assert.equal(result.created, 2);
    assert.equal(result.existingEmail, 1);
    const imported = await db.customer.findMany({
      where: { legacyFirebaseUid: { startsWith: prefix } },
      orderBy: { email: 'asc' },
    });
    assert.equal(imported.length, 2);
    const [verified, unverified] = imported;
    assert.ok(verified && unverified && verified.verifiedAt);
    assert.ok(
      imported.every(
        (x) => x.role === 'customer' && x.passwordHash === '!firebase-reset-required!',
      ),
    );
    assert.equal(verified.verifiedAt.getTime(), now.getTime());
    assert.equal(unverified.verifiedAt, null);
    assert.equal(verified.createdAt.getTime(), 1600000000000);
    const native = await db.customer.findUniqueOrThrow({ where: { email: third.email } });
    assert.equal(native.role, 'superadmin');
    assert.equal(native.passwordHash, 'native-hash');
    assert.equal(native.legacyFirebaseUid, null);
    const repeat = await importCustomers(db, users, true, now);
    assert.equal(repeat.created, 0);
    assert.equal(repeat.alreadyImported, 2);
    await assert.rejects(
      importCustomers(
        db,
        [
          { ...first, email: 'conflicting@example.test' },
          { ...second, localId: prefix + 'new', email: prefix + 'new@example.test' },
        ],
        true,
        now,
      ),
      /conflict/,
    );
    assert.equal(
      await db.customer.count({ where: { legacyFirebaseUid: { startsWith: prefix } } }),
      2,
    );
    const codec = new ScryptPasswordCodec();
    assert.equal(await codec.verify('arbitrary password', unverified.passwordHash), false);
    const store = new PrismaSessionStore(db);
    assert.equal(
      await store.issueChallenge(
        unverified.email,
        'reset',
        'a'.repeat(64),
        new Date(Date.now() + 60000),
      ),
      true,
    );
    const hash = await codec.hash('New private password 123');
    await store.consumeChallenge('a'.repeat(64), 'reset', new Date(), hash);
    const reset = await db.customer.findUniqueOrThrow({ where: { id: unverified.id } });
    assert.ok(reset.verifiedAt);
    assert.equal(reset.role, 'customer');
    assert.equal(await codec.verify('New private password 123', reset.passwordHash), true);
    assert.equal(await db.shopOrder.count(), orders);
    assert.equal(await db.orderOutbox.count(), outbox);
  } finally {
    await db.customer.deleteMany({ where: { email: { startsWith: prefix } } });
    await db.$disconnect();
  }
});
