import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { DatabaseService } from '../src/infrastructure/database.service';
import { PrismaSessionStore } from '../src/modules/identity/infrastructure/prisma-session.store';
import { PrismaIdentityStore } from '../src/modules/identity/infrastructure/prisma-identity.store';
import { ScryptPasswordCodec } from '../src/modules/identity/infrastructure/password-codec';
import { tokenDigest } from '../src/modules/identity/application/session-token';
import { bootstrap } from '../src/bootstrap';

const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
const target = new URL(url);
assert.equal(target.pathname, '/magic_bands_test');
assert.ok(['127.0.0.1', 'localhost'].includes(target.hostname));
process.env.DATABASE_URL = url;
process.env.WEB_ORIGIN = 'http://localhost:3100';
void test('native identities: transactional tokens, session revocation, current permissions and last-owner races', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  await db.$connect();
  try {
    await db.customer.deleteMany();
    await db.roleAudit.deleteMany();
    const store = new PrismaSessionStore(db);
    const roles = new PrismaIdentityStore(db);
    const codec = new ScryptPasswordCodec();
    const hash = await codec.hash('original password 123');
    assert.equal(await codec.verify('original password 123', hash), true);
    assert.equal(await codec.verify('wrong', hash), false);
    assert.equal(await store.createAccount('owner@example.test', hash, 'bg'), true);
    assert.equal(await store.createAccount('owner@example.test', 'overwrite', 'en'), false);
    await assert.rejects(roles.bootstrapSuperadmin('owner@example.test'));
    const token = 'a'.repeat(64);
    const expires = new Date(Date.now() + 60000);
    await store.issueChallenge('owner@example.test', 'verify', tokenDigest(token), expires);
    const uses = await Promise.allSettled([
      store.consumeChallenge(tokenDigest(token), 'verify', new Date()),
      store.consumeChallenge(tokenDigest(token), 'verify', new Date()),
    ]);
    assert.equal(uses.filter((x) => x.status === 'fulfilled').length, 1);
    const owner = await roles.bootstrapSuperadmin('owner@example.test');
    await assert.rejects(roles.bootstrapSuperadmin('owner@example.test'));
    const account = await store.findAccount(owner.email);
    assert.ok(account);
    const rawSession = 'b'.repeat(64);
    await store.createSession(account, tokenDigest(rawSession), expires);
    assert.equal(
      (await store.resolveSession(tokenDigest(rawSession), new Date()))?.role,
      'superadmin',
    );
    await store.createAccount('staff@example.test', hash, 'en');
    await store.issueChallenge('staff@example.test', 'verify', 'verify-staff', expires);
    await store.consumeChallenge('verify-staff', 'verify', new Date());
    const staff = await store.findAccount('staff@example.test');
    assert.ok(staff);
    await roles.changeRole(owner.id, staff.id, 'superadmin');
    const races = await Promise.allSettled([
      roles.changeRole(owner.id, owner.id, 'admin'),
      roles.changeRole(staff.id, staff.id, 'admin'),
    ]);
    assert.equal(races.filter((x) => x.status === 'fulfilled').length, 1);
    assert.equal(await db.customer.count({ where: { role: 'superadmin' } }), 1);
    assert.equal(await db.roleAudit.count(), 3);
    const last = await db.customer.findFirstOrThrow({ where: { role: 'superadmin' } });
    await assert.rejects(roles.changeRole(last.id, last.id, 'customer'));
    const app = await bootstrap(0, 'http://localhost:3100');
    try {
      const base = await app.getUrl();
      const headers = {
        Origin: 'http://localhost:3100',
        'Content-Type': 'application/json',
        Cookie: `magic_session=${rawSession}`,
      };
      const me = await fetch(`${base}/identity/me`, { headers });
      assert.equal(me.status, 200);
      assert.equal(me.headers.get('cache-control'), 'no-store');
      assert.equal((await me.json()).passwordHash, undefined);
      assert.equal(
        (
          await fetch(`${base}/identity/me`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ role: 'superadmin' }),
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await fetch(`${base}/auth/logout`, {
            method: 'POST',
            headers: { ...headers, Origin: 'https://evil.example' },
            body: '{}',
          })
        ).status,
        403,
      );
      const currentOwner = await store.findAccount(owner.email);
      assert.ok(currentOwner);
      if (currentOwner.role === 'admin')
        assert.equal(
          (
            await fetch(`${base}/identity/roles/${last.id}`, {
              method: 'PATCH',
              headers,
              body: JSON.stringify({ role: 'customer' }),
            })
          ).status,
          403,
        );
      await store.issueChallenge(owner.email, 'reset', 'reset-token', expires);
      await store.consumeChallenge('reset-token', 'reset', new Date(), 'new-hash');
      assert.equal(await store.resolveSession(tokenDigest(rawSession), new Date()), null);
      await assert.rejects(store.createSession(account, 'stale-login', expires));
      assert.equal((await fetch(`${base}/identity/me`, { headers })).status, 401);
      await assert.rejects(
        store.consumeChallenge('reset-token', 'reset', new Date(), 'third-hash'),
      );
      await store.issueChallenge(staff.email, 'reset', 'expired', new Date(0));
      await assert.rejects(store.consumeChallenge('expired', 'reset', new Date(), 'hash'));
      const statuses = [];
      for (let i = 0; i < 121; i++) statuses.push((await fetch(`${base}/identity/me`)).status);
      assert.ok(statuses.includes(429));
    } finally {
      await app.close();
    }
  } finally {
    await db.$disconnect();
  }
});
