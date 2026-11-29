import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { DatabaseService } from '../src/infrastructure/database.service';
import { tokenDigest } from '../src/modules/identity/application/session-token';
import { bootstrap } from '../src/bootstrap';

const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
const target = new URL(url);
assert.equal(target.pathname, '/magic_bands_test');
assert.ok(['127.0.0.1', 'localhost'].includes(target.hostname));
process.env.DATABASE_URL = url;
process.env.WEB_ORIGIN = 'http://localhost:3100';
void test('administration HTTP permissions, bounded accounts, audited role changes and public settings persistence', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  await db.$connect();
  try {
    await db.customer.deleteMany();
    await db.roleAudit.deleteMany();
    await db.storeSettings.upsert({
      where: { id: 1 },
      create: { id: 1 },
      update: { contactEmail: null },
    });
    const identities = [];
    for (const [index, role] of (['customer', 'admin', 'superadmin'] as const).entries()) {
      const user = await db.customer.create({
        data: {
          email: role + '@example.test',
          passwordHash: 'test-only',
          role,
          verifiedAt: new Date(),
        },
      });
      const token = String(index + 1).repeat(64);
      await db.session.create({
        data: {
          customerId: user.id,
          tokenHash: tokenDigest(token),
          expiresAt: new Date(Date.now() + 60000),
        },
      });
      identities.push({ ...user, token });
    }
    await db.customer.createMany({
      data: Array.from({ length: 21 }, (_, i) => ({
        email: 'search' + i + '@example.test',
        passwordHash: 'test-only',
      })),
    });
    const [, staff, owner] = identities;
    assert.ok(staff);
    assert.ok(owner);
    const app = await bootstrap(0, 'http://localhost:3100');
    try {
      const base = await app.getUrl();
      const headers = (token: string) => ({
        Cookie: 'magic_session=' + token,
        Origin: 'http://localhost:3100',
        'Content-Type': 'application/json',
      });
      const ownerHeaders = headers(owner.token);
      for (const kind of ['accounts', 'audit', 'products']) {
        assert.equal((await fetch(base + '/admin/grid/' + kind)).status, 401);
        assert.equal(
          (await fetch(base + '/admin/grid/' + kind, { headers: headers(String(1).repeat(64)) }))
            .status,
          403,
        );
      }
      assert.equal(
        (await fetch(base + '/admin/grid/accounts', { headers: headers(staff.token) })).status,
        403,
      );
      assert.equal(
        (await fetch(base + '/admin/grid/audit', { headers: headers(staff.token) })).status,
        403,
      );
      const gridUrl = base + '/admin/grid/accounts?search=search&size=10&direction=desc';
      const firstPage = await (await fetch(gridUrl, { headers: ownerHeaders })).json();
      const secondPage = await (await fetch(gridUrl + '&page=2', { headers: ownerHeaders })).json();
      assert.equal(firstPage.total, 21);
      assert.equal(firstPage.items.length, 10);
      assert.equal(secondPage.items.length, 10);
      assert.equal(
        new Set([...firstPage.items, ...secondPage.items].map((row: { id: string }) => row.id))
          .size,
        20,
      );
      assert.ok(firstPage.items[0].email > firstPage.items[9].email);
      assert.equal('passwordHash' in firstPage.items[0], false);
      const rolePage = await (
        await fetch(base + '/admin/grid/accounts?filter=superadmin', { headers: ownerHeaders })
      ).json();
      assert.equal(rolePage.total, 1);
      assert.equal(
        (await fetch(base + '/admin/grid/accounts?size=1000', { headers: ownerHeaders })).status,
        400,
      );

      assert.equal((await fetch(base + '/admin/overview')).status, 401);
      for (const [i, user] of identities.entries()) {
        assert.equal(
          (await fetch(base + '/admin/overview', { headers: headers(user.token) })).status,
          i === 0 ? 403 : 200,
        );
        for (const path of ['/admin/accounts', '/admin/audit'])
          assert.equal(
            (await fetch(base + path, { headers: headers(user.token) })).status,
            i === 2 ? 200 : 403,
          );
        assert.equal(
          (
            await fetch(base + '/admin/settings', {
              method: 'PATCH',
              headers: headers(user.token),
              body: '{"contactEmail":null}',
            })
          ).status,
          i === 2 ? 200 : 403,
        );
      }
      const list = await fetch(base + '/admin/accounts?search=SEARCH&page=2', {
        headers: ownerHeaders,
      });
      assert.equal(list.headers.get('cache-control'), 'no-store');
      const data = await list.json();
      assert.equal(data.total, 21);
      assert.equal(data.items.length, 1);
      assert.deepEqual(
        Object.keys(data.items[0]).sort(),
        ['disabled', 'email', 'id', 'locale', 'role', 'verified'].sort(),
      );
      for (const query of ['page=0', 'page=10001', 'extra=1'])
        assert.equal(
          (await fetch(base + '/admin/accounts?' + query, { headers: ownerHeaders })).status,
          400,
        );
      assert.equal(
        (
          await fetch(base + '/admin/settings', {
            method: 'PATCH',
            headers: ownerHeaders,
            body: '{"contactEmail":" Hi@Example.test "}',
          })
        ).status,
        200,
      );
      assert.deepEqual(await (await fetch(base + '/store-settings')).json(), {
        contactEmail: 'hi@example.test',
      });
      assert.equal(
        (await db.storeSettings.findUniqueOrThrow({ where: { id: 1 } })).contactEmail,
        'hi@example.test',
      );
      assert.equal(
        (
          await fetch(base + '/admin/settings', {
            method: 'PATCH',
            headers: ownerHeaders,
            body: '{"contactEmail":"bad"}',
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await fetch(base + '/admin/settings', {
            method: 'PATCH',
            headers: { ...ownerHeaders, Origin: 'https://evil.example' },
            body: '{"contactEmail":null}',
          })
        ).status,
        403,
      );
      const change = (id: string, role: string) =>
        fetch(base + '/identity/roles/' + id, {
          method: 'PATCH',
          headers: ownerHeaders,
          body: JSON.stringify({ role }),
        });
      assert.equal((await change(staff.id, 'customer')).status, 200);
      assert.equal(
        (await fetch(base + '/admin/overview', { headers: headers(staff.token) })).status,
        403,
      );
      assert.equal((await change(owner.id, 'admin')).status, 409);
      const inactive = await db.customer.findUniqueOrThrow({
        where: { email: 'search0@example.test' },
      });
      assert.equal((await change(inactive.id, 'admin')).status, 409);
      const audit = await (await fetch(base + '/admin/audit', { headers: ownerHeaders })).json();
      assert.equal(audit.length, 1);
      assert.equal(audit[0].actor, owner.email);
      assert.equal(audit[0].target, staff.email);
      await fetch(base + '/admin/settings', {
        method: 'PATCH',
        headers: ownerHeaders,
        body: '{"contactEmail":null}',
      });
      assert.deepEqual(await (await fetch(base + '/store-settings')).json(), {
        contactEmail: null,
      });
      await db.session.deleteMany({ where: { customerId: owner.id } });
      assert.equal((await fetch(base + '/admin/accounts', { headers: ownerHeaders })).status, 401);
    } finally {
      await app.close();
    }
  } finally {
    await db.$disconnect();
  }
});
