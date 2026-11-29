jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(() => ({ $disconnect: jest.fn().mockResolvedValue(undefined) })),
}));
jest.mock('./seed', () => ({ seedCatalog: jest.fn() }));
afterEach(() => {
  process.exitCode = 0;
  delete process.env.DATABASE_URL;
  jest.restoreAllMocks();
});
test.each([true, false])('seed entry disconnects even on failure: success=%s', async (success) => {
  jest.resetModules();
  const { seedCatalog } = await import('./seed');
  const { PrismaClient } = await import('@prisma/client');
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  if (success) {
    process.env.DATABASE_URL = 'postgresql://local';
    jest.mocked(seedCatalog).mockResolvedValue();
  } else {
    jest.mocked(seedCatalog).mockRejectedValue(new Error('failed'));
  }
  await import('./seed-main');
  await new Promise((resolve) => setImmediate(resolve));
  expect(seedCatalog).toHaveBeenCalledWith(expect.anything(), success ? 'postgresql://local' : '');
  const instance = jest.mocked(PrismaClient).mock.results[0]?.value as { $disconnect: jest.Mock };
  expect(instance.$disconnect).toHaveBeenCalled();
  expect(error).toHaveBeenCalledTimes(success ? 0 : 1);
});
