import 'reflect-metadata';
import { AdministrationController } from './api/administration.controller';
import { StoreSettingsController } from './api/store-settings.controller';
import { AdministrationService } from './application/administration.service';
import { AdministrationStore } from './application/administration.store';
import { PrismaAdministrationStore } from './infrastructure/prisma-administration.store';
import { DatabaseService } from '../../infrastructure/database.service';
import { AdministrationModule } from './administration.module';

class Store extends AdministrationStore {
  overview = jest.fn().mockResolvedValue({ products: 2, activeProducts: 1 });
  accounts = jest.fn().mockResolvedValue({ items: [], total: 0, page: 1 });
  audit = jest.fn().mockResolvedValue([]);
  settings = jest.fn().mockResolvedValue({ contactEmail: null });
  updateSettings = jest.fn().mockResolvedValue({ contactEmail: 'hi@example.test' });
}
test('controllers validate strict bounded requests and delegate through use cases', async () => {
  const store = new Store();
  const service = new AdministrationService(store);
  const controller = new AdministrationController(service);
  await expect(controller.overview()).resolves.toEqual({ products: 2, activeProducts: 1 });
  await expect(controller.accounts({})).resolves.toEqual({ items: [], total: 0, page: 1 });
  expect(store.accounts).toHaveBeenCalledWith('', 1);
  await controller.accounts({ search: ' EMAIL ', page: '2' });
  expect(store.accounts).toHaveBeenCalledWith('EMAIL', 2);
  for (const input of [
    { page: 0 },
    { page: 10001 },
    { search: 'x'.repeat(101) },
    { role: 'admin' },
  ])
    expect(() => controller.accounts(input)).toThrow();
  await expect(controller.audit()).resolves.toEqual([]);
  expect(() => controller.updateSettings({ contactEmail: 'javascript:bad' })).toThrow();
  expect(() => controller.updateSettings({ contactEmail: null, extra: 1 })).toThrow();
  await controller.updateSettings({ contactEmail: ' HI@example.test ' });
  expect(store.updateSettings).toHaveBeenCalledWith({ contactEmail: 'hi@example.test' });
  await expect(new StoreSettingsController(service).settings()).resolves.toEqual({
    contactEmail: null,
  });
  expect(Reflect.getMetadata('controllers', AdministrationModule)).toContain(
    AdministrationController,
  );
});
test('Prisma queries are bounded and exclude credential fields, with validated responses', async () => {
  const db = new DatabaseService();
  const store = new PrismaAdministrationStore(db);
  const id = '00000000-0000-4000-8000-000000000001';
  const rows = [
    {
      id,
      email: 'hi@example.test',
      role: 'customer',
      locale: 'bg',
      verifiedAt: null,
      disabled: false,
    },
    {
      id,
      email: 'hi@example.test',
      role: 'admin',
      locale: 'bg',
      verifiedAt: new Date(),
      disabled: false,
    },
  ];
  const transaction = jest
    .spyOn(db, '$transaction')
    .mockResolvedValueOnce([2, 1])
    .mockResolvedValueOnce([rows, 22]);
  const find = jest.spyOn(db.customer, 'findMany');
  await expect(store.overview()).resolves.toEqual({ products: 2, activeProducts: 1 });
  const list = await store.accounts('HI', 2);
  expect(list.items.map((row) => row.verified)).toEqual([false, true]);
  expect(list.total).toBe(22);
  expect(find).toHaveBeenCalledWith(
    expect.objectContaining({
      skip: 20,
      take: 20,
      where: { email: { contains: 'HI', mode: 'insensitive' } },
      select: { id: true, email: true, role: true, locale: true, verifiedAt: true, disabled: true },
    }),
  );
  expect(transaction).toHaveBeenCalledTimes(2);
  const auditId = '00000000-0000-4000-8000-000000000002';
  jest.spyOn(db.roleAudit, 'findMany').mockResolvedValue([
    {
      id: auditId,
      actorId: 'bootstrap',
      targetId: id,
      previousRole: 'customer',
      nextRole: 'superadmin',
      createdAt: new Date(0),
    },
    {
      id: auditId,
      actorId: id,
      targetId: auditId,
      previousRole: 'admin',
      nextRole: 'customer',
      createdAt: new Date(0),
    },
  ]);
  find.mockResolvedValue([{ id, email: 'hi@example.test' }] as never);
  await expect(store.audit()).resolves.toEqual([
    {
      id: auditId,
      actor: 'bootstrap',
      target: 'hi@example.test',
      previousRole: 'customer',
      nextRole: 'superadmin',
      createdAt: new Date(0).toISOString(),
    },
    {
      id: auditId,
      actor: 'hi@example.test',
      target: auditId,
      previousRole: 'admin',
      nextRole: 'customer',
      createdAt: new Date(0).toISOString(),
    },
  ]);
  const settings = jest
    .spyOn(db.storeSettings, 'findUnique')
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ id: 1, contactEmail: null })
    .mockResolvedValueOnce({ id: 1, contactEmail: 'hi@example.test' });
  await expect(store.settings()).resolves.toEqual({ contactEmail: null });
  await store.settings();
  await expect(store.settings()).resolves.toEqual({ contactEmail: 'hi@example.test' });
  expect(settings).toHaveBeenCalledTimes(3);
  const update = jest
    .spyOn(db.storeSettings, 'upsert')
    .mockResolvedValue({ id: 1, contactEmail: null });
  await expect(store.updateSettings({ contactEmail: null })).resolves.toEqual({
    contactEmail: null,
  });
  expect(update).toHaveBeenCalledWith({
    where: { id: 1 },
    create: { id: 1, contactEmail: null },
    update: { contactEmail: null },
  });
});
