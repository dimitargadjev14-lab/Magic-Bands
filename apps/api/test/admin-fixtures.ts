import { fixtureId } from '../../../test/fixtures/identity';
import { orderFixtures } from './order-fixtures';
// Local, isolated E2E identities only. Never imported into the application.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { DatabaseService } from '../src/infrastructure/database.service';
import { ScryptPasswordCodec } from '../src/modules/identity/infrastructure/password-codec';

export async function seedAdminFixtures() {
  const target = new URL(process.env.DATABASE_URL ?? '');
  assert.equal(target.pathname, '/magic_bands_test');
  assert.ok(['127.0.0.1', 'localhost'].includes(target.hostname));
  const db = new DatabaseService();
  await db.$connect();
  try {
    await db.orderAudit.deleteMany();
    await db.orderOutbox.deleteMany();
    await db.shopOrder.deleteMany();
    await db.checkoutQuote.deleteMany();
    await db.product.updateMany({
      where: { variants: { some: { sku: { startsWith: 'E2E-' } } } },
      data: { active: false },
    });
    const passwordHash = await new ScryptPasswordCodec().hash('Admin fixture password 123');
    for (const project of ['desktop-chromium', 'mobile-chromium', 'firefox', 'webkit']) {
      for (let index = 0; index < 23; index++) {
        const email = `grid-${project}-${String(index).padStart(2, '0')}@example.test`;
        const data = {
          role: 'customer' as const,
          passwordHash,
          verifiedAt: new Date(),
          disabled: false,
        };
        const account = await db.customer.upsert({
          where: { email },
          create: { id: fixtureId(email), email, ...data },
          update: data,
        });
        await db.roleAudit.deleteMany({ where: { targetId: account.id } });
      }

      for (const role of ['customer', 'admin', 'superadmin'] as const) {
        const email = role + '-' + project + '@example.test';
        const data = { role, passwordHash, verifiedAt: new Date(), disabled: false };
        const account = await db.customer.upsert({
          where: { email },
          create: { id: fixtureId(email), email, ...data },
          update: data,
        });
        await db.roleAudit.deleteMany({
          where: { OR: [{ actorId: account.id }, { targetId: account.id }] },
        });
        await db.session.deleteMany({ where: { customerId: account.id } });
        if (role === 'customer') await orderFixtures(db, project, account.id);
      }
    }
  } finally {
    await db.$disconnect();
  }
}
