import { PrismaClient } from '@prisma/client';
import { seedCatalog } from './seed';
test('seed is repeatable and uses a stable primary key', async () => {
  const db = new PrismaClient();
  jest.spyOn(db.product, 'count').mockResolvedValue(0);
  const upsert = jest.spyOn(db.product, 'upsert').mockResolvedValue({
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Лилава гривна',
    priceCents: 120,
    currency: 'EUR',
    active: true,
    customizable: false,
    revision: 0,
    legacyId: null,
    categoryBg: 'Гривни',
    categoryEn: 'Bracelets',
    images: [],
  });
  await seedCatalog(db, 'postgresql://magic:local@127.0.0.1:55432/magic_bands');
  await seedCatalog(db, 'postgresql://magic:local@localhost:55433/magic_bands_test');
  expect(upsert).toHaveBeenCalledTimes(2);
  expect(upsert.mock.calls[0]).toEqual(upsert.mock.calls[1]);
});
test.each([
  'postgresql://user@remote.example/magic_bands',
  'postgresql://user@localhost/production',
  'bad',
])('refuses unsafe target %s', async (url) => {
  const db = new PrismaClient();
  const upsert = jest.spyOn(db.product, 'upsert');
  await expect(seedCatalog(db, url)).rejects.toThrow();
  expect(upsert).not.toHaveBeenCalled();
});

test('demo seed preserves an imported development catalog', async () => {
  const db = new PrismaClient();
  jest.spyOn(db.product, 'count').mockResolvedValue(37);
  const upsert = jest.spyOn(db.product, 'upsert');
  await seedCatalog(db, 'postgresql://magic@localhost/magic_bands');
  expect(upsert).not.toHaveBeenCalled();
});
