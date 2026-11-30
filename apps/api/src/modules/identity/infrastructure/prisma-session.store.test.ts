import 'reflect-metadata';
import { DatabaseService } from '../../../infrastructure/database.service';
import { PrismaSessionStore } from './prisma-session.store';

const account = {
  legacyFirebaseUid: null,
  id: '00000000-0000-4000-8000-000000000001',
  email: 'a@example.test',
  role: 'customer' as const,
  locale: 'bg' as const,
  passwordHash: 'hash',
  verifiedAt: new Date(),
  disabled: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};
function setup() {
  const db = new DatabaseService();
  const tx = {
    $queryRaw: jest.fn(),
    customer: { findUnique: jest.fn().mockResolvedValue(account), update: jest.fn() },
    session: { create: jest.fn(), deleteMany: jest.fn() },
    authChallenge: {
      upsert: jest.fn(),
      findUnique: jest.fn().mockResolvedValue({
        customerId: account.id,
        kind: 'verify',
        expiresAt: new Date(Date.now() + 10000),
      }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  jest
    .spyOn(db, '$transaction')
    .mockImplementation(async (fn) => (fn as (transaction: unknown) => Promise<unknown>)(tx));
  return { db, tx, store: new PrismaSessionStore(db) };
}
test('account creation never updates existing accounts; lookup omits secrets from profile responses', async () => {
  const { db, store } = setup();
  const create = jest
    .spyOn(db.customer, 'createMany')
    .mockResolvedValueOnce({ count: 1 })
    .mockResolvedValueOnce({ count: 0 });
  await expect(store.createAccount(account.email, 'hash', 'bg')).resolves.toBe(true);
  await expect(store.createAccount(account.email, 'other', 'en')).resolves.toBe(false);
  expect(create).toHaveBeenCalledWith({
    data: [{ email: account.email, passwordHash: 'hash', locale: 'bg' }],
    skipDuplicates: true,
  });
  jest.spyOn(db.customer, 'findUnique').mockResolvedValueOnce(account).mockResolvedValueOnce(null);
  await expect(store.findAccount(account.email)).resolves.toMatchObject({ passwordHash: 'hash' });
  await expect(store.findAccount('missing')).resolves.toBeNull();
});
test('session creation rechecks account under lock to prevent concurrent password reset races', async () => {
  const { tx, store } = setup();
  for (const current of [
    null,
    { ...account, disabled: true },
    { ...account, verifiedAt: null },
    { ...account, passwordHash: 'new' },
  ]) {
    tx.customer.findUnique.mockResolvedValueOnce(current);
    await expect(store.createSession(account, 'digest', new Date())).rejects.toThrow();
  }
  expect(tx.session.create).not.toHaveBeenCalled();
  const expiresAt = new Date();
  await store.createSession(account, 'digest', expiresAt);
  expect(tx.session.create).toHaveBeenCalledWith({
    data: { customerId: account.id, tokenHash: 'digest', expiresAt },
  });
});
test('session resolution checks expiry and current identity state; logout is idempotent', async () => {
  const { db, store } = setup();
  const now = new Date();
  const row = {
    tokenHash: 'hash',
    customerId: account.id,
    expiresAt: new Date(now.getTime() + 1000),
    customer: account,
  };
  const find = jest.spyOn(db.session, 'findUnique');
  for (const value of [
    null,
    { ...row, expiresAt: now },
    { ...row, customer: { ...account, disabled: true } },
    { ...row, customer: { ...account, verifiedAt: null } },
  ]) {
    find.mockResolvedValueOnce(value as never);
    await expect(store.resolveSession('hash', now)).resolves.toBeNull();
  }
  find.mockResolvedValueOnce(row as never);
  const profile = await store.resolveSession('hash', now);
  expect(profile).toMatchObject({ role: 'customer' });
  expect(profile).not.toHaveProperty('passwordHash');
  const revoke = jest.spyOn(db.session, 'deleteMany').mockResolvedValue({ count: 0 });
  await store.revokeSession('hash');
  expect(revoke).toHaveBeenCalledWith({ where: { tokenHash: 'hash' } });
});
test('challenge issuance rejects absent/disabled accounts and already verified verification requests', async () => {
  const { tx, store } = setup();
  for (const current of [null, { ...account, disabled: true }, account]) {
    tx.customer.findUnique.mockResolvedValueOnce(current);
    await expect(store.issueChallenge(account.email, 'verify', 'hash', new Date())).resolves.toBe(
      false,
    );
  }
  tx.customer.findUnique.mockResolvedValueOnce({ ...account, verifiedAt: null });
  await expect(store.issueChallenge(account.email, 'verify', 'hash', new Date())).resolves.toBe(
    true,
  );
  await expect(store.issueChallenge(account.email, 'reset', 'hash', new Date())).resolves.toBe(
    true,
  );
  expect(tx.authChallenge.upsert).toHaveBeenCalledTimes(2);
});
test('consumption checks purpose/expiry and atomically claims once, resetting password revokes all sessions', async () => {
  const { tx, store } = setup();
  const now = new Date();
  for (const challenge of [
    null,
    { kind: 'reset', expiresAt: new Date(now.getTime() + 1000) },
    { kind: 'verify', expiresAt: now },
  ]) {
    tx.authChallenge.findUnique.mockResolvedValueOnce(challenge);
    await expect(store.consumeChallenge('hash', 'verify', now)).rejects.toThrow('INVALID_LINK');
  }
  for (const current of [null, { ...account, disabled: true }]) {
    tx.customer.findUnique.mockResolvedValueOnce(current);
    await expect(store.consumeChallenge('hash', 'verify', now)).rejects.toThrow();
  }
  tx.authChallenge.deleteMany.mockResolvedValueOnce({ count: 0 });
  await expect(store.consumeChallenge('hash', 'verify', now)).rejects.toThrow();
  expect(tx.customer.update).not.toHaveBeenCalled();
  await store.consumeChallenge('hash', 'verify', now);
  expect(tx.session.deleteMany).not.toHaveBeenCalled();
  tx.authChallenge.findUnique.mockResolvedValueOnce({
    customerId: account.id,
    kind: 'reset',
    expiresAt: new Date(now.getTime() + 1000),
  });
  await store.consumeChallenge('hash', 'reset', now, 'newhash');
  expect(tx.customer.update).toHaveBeenCalledWith({
    where: { id: account.id },
    data: { verifiedAt: now, passwordHash: 'newhash' },
  });
  expect(tx.session.deleteMany).toHaveBeenCalledWith({ where: { customerId: account.id } });
  expect(tx.authChallenge.deleteMany).toHaveBeenCalledWith({ where: { customerId: account.id } });
});
