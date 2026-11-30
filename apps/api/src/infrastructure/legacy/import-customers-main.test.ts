jest.mock('node:fs/promises', () => ({ readFile: jest.fn().mockResolvedValue('private export') }));
jest.mock('../database.service', () => ({
  DatabaseService: jest.fn(() => ({ $disconnect: jest.fn().mockResolvedValue(undefined) })),
}));
jest.mock('./legacy-customer', () => ({
  assertCustomerImportTarget: jest.fn(),
  decodeLegacyCustomers: jest.fn().mockReturnValue([]),
}));
jest.mock('./import-customers', () => ({
  importCustomers: jest.fn().mockResolvedValue({ created: 0 }),
}));
const previous = { ...process.env };
afterEach(() => {
  process.env = { ...previous };
  process.exitCode = 0;
  jest.restoreAllMocks();
});
test.each([true, false])(
  'CLI passes checked input and explicit apply=%s, then disconnects',
  async (apply) => {
    jest.resetModules();
    process.env.DATABASE_URL = 'local';
    process.env.APP_ENV = 'staging';
    process.env.LEGACY_AUTH_FILE = 'private.json';
    process.env.LEGACY_AUTH_SHA256 = 'checksum';
    if (apply) process.env.APPLY_LEGACY_IMPORT = 'yes';
    else delete process.env.APPLY_LEGACY_IMPORT;
    const log = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const { DatabaseService } = await import('../database.service');
    const { decodeLegacyCustomers } = await import('./legacy-customer');
    const { importCustomers } = await import('./import-customers');
    await import('./import-customers-main');
    await new Promise((resolve) => setImmediate(resolve));
    expect(decodeLegacyCustomers).toHaveBeenCalledWith('private export', 'checksum');
    expect(importCustomers).toHaveBeenCalledWith(expect.anything(), [], apply, expect.any(Date));
    expect(log).toHaveBeenCalledWith('{"created":0}\n');
    expect(jest.mocked(DatabaseService).mock.results[0]?.value.$disconnect).toHaveBeenCalled();
  },
);
test('missing input fails without opening database and only reports a safe message', async () => {
  jest.resetModules();
  delete process.env.DATABASE_URL;
  delete process.env.APP_ENV;
  delete process.env.LEGACY_AUTH_FILE;
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const { DatabaseService } = await import('../database.service');
  const { assertCustomerImportTarget } = await import('./legacy-customer');
  await import('./import-customers-main');
  await new Promise((resolve) => setImmediate(resolve));
  expect(assertCustomerImportTarget).toHaveBeenCalledWith('', 'development');
  expect(DatabaseService).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalled();
  expect(process.exitCode).toBe(1);
});
test('failure disconnects and does not log raw database/credential errors', async () => {
  jest.resetModules();
  process.env.LEGACY_AUTH_FILE = 'private.json';
  delete process.env.LEGACY_AUTH_SHA256;
  const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const { DatabaseService } = await import('../database.service');
  const { importCustomers } = await import('./import-customers');
  const { decodeLegacyCustomers } = await import('./legacy-customer');
  jest.mocked(importCustomers).mockRejectedValue(new Error('sensitive failure'));
  await import('./import-customers-main');
  await new Promise((resolve) => setImmediate(resolve));
  expect(decodeLegacyCustomers).toHaveBeenCalledWith('private export', '');
  expect(jest.mocked(DatabaseService).mock.results[0]?.value.$disconnect).toHaveBeenCalled();
  expect(log.mock.calls.flat().join('')).not.toContain('sensitive failure');
  expect(process.exitCode).toBe(1);
});
