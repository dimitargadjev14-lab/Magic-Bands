import 'reflect-metadata';
import { DatabaseService } from '../../../infrastructure/database.service';
import { PrismaIdentityStore } from './prisma-identity.store';

const owner = {
  legacyFirebaseUid: null,
  id: '00000000-0000-4000-8000-000000000001',
  email: 'owner@example.test',
  passwordHash: 'hash',
  verifiedAt: new Date(),
  disabled: false,
  role: 'superadmin',
  locale: 'bg',
  createdAt: new Date(),
  updatedAt: new Date(),
};
function setup() {
  const db = new DatabaseService();
  const tx = {
    $executeRaw: jest.fn(),
    customer: {
      findUnique: jest.fn().mockResolvedValue(owner),
      count: jest.fn().mockResolvedValue(2),
      update: jest.fn().mockResolvedValue(owner),
      upsert: jest.fn().mockResolvedValue(owner),
    },
    roleAudit: { create: jest.fn() },
  };
  jest
    .spyOn(db, '$transaction')
    .mockImplementation(async (fn) => (fn as (transaction: unknown) => Promise<unknown>)(tx));
  return { db, tx, store: new PrismaIdentityStore(db) };
}
test('persists locale independently of roles', async () => {
  const { db, store } = setup();
  const update = jest
    .spyOn(db.customer, 'update')
    .mockResolvedValue({ ...owner, role: 'customer', locale: 'en' });
  await expect(store.updateLocale(owner.id, 'en')).resolves.toMatchObject({ locale: 'en' });
  expect(update).toHaveBeenCalledWith({ where: { id: owner.id }, data: { locale: 'en' } });
});
test('locks, checks the current actor, protects the last superadmin and writes audit with mutation', async () => {
  const { tx, store } = setup();
  tx.customer.findUnique.mockResolvedValueOnce(null);
  await expect(store.changeRole(owner.id, owner.id, 'admin')).rejects.toThrow();
  tx.customer.findUnique.mockResolvedValueOnce({ ...owner, disabled: true });
  await expect(store.changeRole(owner.id, owner.id, 'admin')).rejects.toThrow();
  tx.customer.findUnique.mockResolvedValueOnce({ ...owner, role: 'admin' });
  await expect(store.changeRole(owner.id, owner.id, 'admin')).rejects.toThrow();
  tx.customer.findUnique.mockResolvedValueOnce(owner).mockResolvedValueOnce(null);
  await expect(store.changeRole(owner.id, owner.id, 'admin')).rejects.toThrow();
  tx.customer.count.mockResolvedValueOnce(1);
  await expect(store.changeRole(owner.id, owner.id, 'admin')).rejects.toThrow('LAST_SUPERADMIN');
  expect(tx.customer.update).not.toHaveBeenCalled();
  await expect(store.changeRole(owner.id, owner.id, 'admin')).resolves.toMatchObject({
    id: owner.id,
  });
  expect(tx.$executeRaw).toHaveBeenCalled();
  expect(tx.customer.update).toHaveBeenCalledWith({
    where: { id: owner.id },
    data: { role: 'admin' },
  });
  expect(tx.roleAudit.create).toHaveBeenCalledWith({
    data: { actorId: owner.id, targetId: owner.id, previousRole: 'superadmin', nextRole: 'admin' },
  });
});
test('bootstrap is one-time and audited inside the same transaction', async () => {
  const { tx, store } = setup();
  await expect(store.bootstrapSuperadmin(owner.email)).rejects.toThrow('ALREADY_BOOTSTRAPPED');
  tx.customer.count.mockResolvedValueOnce(0);
  await expect(store.bootstrapSuperadmin(owner.email)).resolves.toMatchObject({
    role: 'superadmin',
  });
  expect(tx.roleAudit.create).toHaveBeenCalledWith({
    data: {
      actorId: 'bootstrap',
      targetId: owner.id,
      previousRole: 'superadmin',
      nextRole: 'superadmin',
    },
  });
});

test.each([null, { ...owner, disabled: true }, { ...owner, verifiedAt: null }])(
  'bootstrap rejects unverified or disabled/missing accounts',
  async (profile) => {
    const { tx, store } = setup();
    tx.customer.count.mockResolvedValue(0);
    tx.customer.findUnique.mockResolvedValue(profile);
    await expect(store.bootstrapSuperadmin(owner.email)).rejects.toThrow(
      'VERIFIED_ACCOUNT_REQUIRED',
    );
  },
);

test('inactive targets cannot receive privileges but their roles can be removed', async () => {
  const { tx, store } = setup();
  for (const target of [
    { ...owner, disabled: true },
    { ...owner, verifiedAt: null },
  ]) {
    tx.customer.findUnique.mockResolvedValueOnce(owner).mockResolvedValueOnce(target);
    await expect(store.changeRole(owner.id, owner.id, 'admin')).rejects.toThrow('INACTIVE_ACCOUNT');
  }
  tx.customer.findUnique
    .mockResolvedValueOnce(owner)
    .mockResolvedValueOnce({ ...owner, disabled: true });
  await expect(store.changeRole(owner.id, owner.id, 'customer')).resolves.toMatchObject({
    id: owner.id,
  });
});
