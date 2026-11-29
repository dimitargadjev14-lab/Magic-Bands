import 'reflect-metadata';
import { gridQuerySchema } from '@magic/contracts';
import { GridController } from './api/grid.controller';
import { GridService } from './application/grid.service';
import { GridStore } from './application/grid.store';
import { GridModule } from './grid.module';
import { PrismaGridStore } from './infrastructure/prisma-grid.store';
import { DatabaseService } from '../../infrastructure/database.service';
import { productRecord } from '../../../../../test/fixtures/product';
class Store extends GridStore {
  read = jest.fn().mockResolvedValue({ items: [], total: 0, page: 1 });
}
test('grid entry points validate bounded queries and per-list filters before persistence', async () => {
  const store = new Store();
  const controller = new GridController(new GridService(store));
  await controller.accounts({});
  expect(store.read).toHaveBeenCalledWith('accounts', gridQuerySchema.parse({}));
  await controller.audit({ filter: 'admin', direction: 'desc' });
  await controller.products({ filter: 'draft', search: ' BRACELET ' });
  expect(store.read).toHaveBeenLastCalledWith(
    'products',
    expect.objectContaining({ search: 'BRACELET', filter: 'draft' }),
  );
  for (const input of [
    { size: 1000 },
    { page: 0 },
    { direction: 'SQL' },
    { extra: true },
    { filter: 'published' },
  ])
    expect(() => controller.accounts(input)).toThrow();
  expect(() => controller.products({ filter: 'superadmin' })).toThrow();
  expect(Reflect.getMetadata('controllers', GridModule)).toEqual([GridController]);
});
test('grid queries apply server-side filters and stable sorting before pagination, count the same snapshot and exclude credentials', async () => {
  const db = new DatabaseService();
  const store = new PrismaGridStore(db);
  const id = productRecord.id;
  const customer = {
    id,
    email: 'a@example.test',
    role: 'admin',
    locale: 'bg',
    disabled: false,
    verifiedAt: new Date(0),
  };
  const tx = {
    product: {
      findMany: jest.fn().mockResolvedValue([productRecord]),
      count: jest.fn().mockResolvedValue(25),
    },
    customer: {
      findMany: jest.fn().mockResolvedValue([customer]),
      count: jest.fn().mockResolvedValue(25),
    },
    roleAudit: {
      findMany: jest.fn().mockResolvedValue([
        {
          id,
          actorId: 'bootstrap',
          targetId: id,
          previousRole: 'customer',
          nextRole: 'admin',
          createdAt: new Date(0),
        },
        {
          id,
          actorId: id,
          targetId: '00000000-0000-4000-8000-000000000999',
          previousRole: 'admin',
          nextRole: 'customer',
          createdAt: new Date(0),
        },
      ]),
      count: jest.fn().mockResolvedValue(25),
    },
  };
  const transaction = jest
    .spyOn(db, '$transaction')
    .mockImplementation((async (run: (db: typeof tx) => Promise<unknown>) => run(tx)) as never);
  const q = gridQuerySchema.parse({ page: 2, size: 10, direction: 'desc', search: 'a' });
  for (const filter of ['all', 'published', 'draft'] as const) {
    const result = await store.read('products', { ...q, filter });
    expect(result).toMatchObject({ total: 25, page: 2, items: [{ id }] });
    expect(tx.product.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: [{ name: 'desc' }, { id: 'desc' }],
        where: expect.objectContaining(filter === 'all' ? {} : { active: filter === 'published' }),
      }),
    );
  }
  await store.read('accounts', { ...q, filter: 'admin' });
  expect(tx.customer.findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({
      where: { email: { contains: 'a', mode: 'insensitive' }, role: 'admin' },
      select: { id: true, email: true, locale: true, role: true, disabled: true, verifiedAt: true },
    }),
  );
  tx.customer.findMany.mockResolvedValue([{ ...customer, verifiedAt: null }] as never);
  await expect(store.read('accounts', q)).resolves.toMatchObject({ items: [{ verified: false }] });
  for (const filter of ['all', 'customer'] as const) {
    const result = await store.read('audit', { ...q, filter });
    expect(result).toMatchObject({
      items: [
        { actor: 'bootstrap', target: 'a@example.test' },
        { actor: 'a@example.test', target: '00000000-0000-4000-8000-000000000999' },
      ],
    });
    expect(tx.roleAudit.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        skip: 10,
        take: 10,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(tx.customer.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { id: { in: [id, id, '00000000-0000-4000-8000-000000000999'] } },
      }),
    );
  }
  expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: 'RepeatableRead',
  });
});
