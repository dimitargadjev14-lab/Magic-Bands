import { getStorageToken, type ThrottlerStorageService } from '@nestjs/throttler';
import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { DatabaseService } from '../src/infrastructure/database.service';
import { seedCatalog } from '../src/infrastructure/seed';
import { seedAdminFixtures } from './admin-fixtures';
import { OrderWorker } from '../src/modules/checkout/application/order-worker.service';
import { OrderMailer } from '../src/modules/checkout/application/order.store';
import { readSession, tokenDigest } from '../src/modules/identity/application/session-token';
export function installTestControl(app: INestApplication) {
  const target = new URL(process.env.DATABASE_URL ?? '');
  assert.equal(target.pathname, '/magic_bands_test');
  assert.ok(['localhost', '127.0.0.1'].includes(target.hostname));
  const db = app.get(DatabaseService);
  const worker = app.get(OrderWorker);
  worker.onModuleDestroy(); // Tests advance the real durable worker explicitly.
  const mailer = app.get(OrderMailer);
  const send = mailer.send.bind(mailer);
  let failMail = false;
  mailer.send = async (job) => {
    if (failMail) throw new Error('Test mail outage');
    await send(job);
  };
  app
    .getHttpAdapter()
    .post(
      '/__test/:action',
      async (req: IncomingMessage & { params: { action: string } }, res: ServerResponse) => {
        if (req.headers['x-magic-test'] !== 'isolated-local-e2e') {
          res.writeHead(403);
          res.end();
          return;
        }
        try {
          switch (req.params.action) {
            case 'reset':
              failMail = false;
              app.get<ThrottlerStorageService>(getStorageToken()).onApplicationShutdown();
              await db.$executeRawUnsafe(
                'TRUNCATE "OrderAudit", "OrderOutbox", "ShopOrder", "CheckoutQuote", "RoleAudit", "AuthChallenge", "Session", "Customer", "ProductVariant", "ProductTranslation", "Product", "ProductMedia", "StoreSettings" RESTART IDENTITY CASCADE',
              );
              await seedCatalog(db, target.href);
              await seedAdminFixtures();
              break;
            case 'expire-session': {
              const raw = readSession(req.headers.cookie);
              assert.ok(raw);
              await db.session.update({
                where: { tokenHash: tokenDigest(raw) },
                data: { expiresAt: new Date(0) },
              });
              break;
            }
            case 'last-owner': {
              const raw = readSession(req.headers.cookie);
              assert.ok(raw);
              const session = await db.session.findUniqueOrThrow({
                where: { tokenHash: tokenDigest(raw) },
              });
              await db.customer.updateMany({
                where: { id: { not: session.customerId }, role: 'superadmin' },
                data: { role: 'customer' },
              });
              break;
            }
            case 'mail-fail':
              failMail = true;
              break;
            case 'mail-restore':
              failMail = false;
              break;
            case 'worker':
              await worker.run();
              break;
            case 'retry-mail':
              await db.orderOutbox.updateMany({
                where: { sentAt: null },
                data: { availableAt: new Date(0) },
              });
              await worker.run();
              break;
            default:
              throw new Error('Unknown test control');
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.writeHead(500);
          res.end();
        }
      },
    );
}
