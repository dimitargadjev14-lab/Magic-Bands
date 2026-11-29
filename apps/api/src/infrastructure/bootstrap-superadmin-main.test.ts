jest.mock('./database.service', () => ({
  DatabaseService: jest.fn(() => ({ $disconnect: jest.fn().mockResolvedValue(undefined) })),
}));
jest.mock('../modules/identity/infrastructure/prisma-identity.store', () => ({
  PrismaIdentityStore: jest.fn(),
}));
jest.mock('../modules/identity/infrastructure/bootstrap-superadmin', () => ({
  bootstrapSuperadmin: jest.fn(),
}));
afterEach(() => {
  process.exitCode = 0;
  delete process.env.BOOTSTRAP_EMAIL;
  jest.restoreAllMocks();
});
test.each([true, false])('bootstrap entry closes resources success=%s', async (success) => {
  jest.resetModules();
  const { bootstrapSuperadmin } =
    await import('../modules/identity/infrastructure/bootstrap-superadmin');
  const { DatabaseService } = await import('./database.service');
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  if (success) {
    process.env.BOOTSTRAP_EMAIL = 'owner@example.test';
    jest.mocked(bootstrapSuperadmin).mockResolvedValue({} as never);
  } else jest.mocked(bootstrapSuperadmin).mockRejectedValue(new Error('failure'));
  await import('./bootstrap-superadmin-main');
  await new Promise((resolve) => setImmediate(resolve));
  expect(bootstrapSuperadmin).toHaveBeenCalledWith(
    expect.anything(),
    success ? 'owner@example.test' : '',
  );
  const db = jest.mocked(DatabaseService).mock.results[0]?.value as { $disconnect: jest.Mock };
  expect(db.$disconnect).toHaveBeenCalled();
  expect(log).toHaveBeenCalledTimes(success ? 0 : 1);
});
