jest.mock('node:fs/promises', () => ({ readFile: jest.fn().mockResolvedValue('{}') }));
jest.mock('../database.service', () => ({
  DatabaseService: jest.fn(() => ({
    product: { findUnique: jest.fn().mockResolvedValue(null) },
    $disconnect: jest.fn().mockResolvedValue(undefined),
  })),
}));
jest.mock('../../modules/product-management/infrastructure/prisma-product.store', () => ({
  PrismaProductStore: jest.fn(() => ({ save: jest.fn() })),
}));
jest.mock('../../modules/media/application/media.service', () => ({
  MediaService: jest.fn(() => ({ upload: jest.fn() })),
}));
jest.mock('../../modules/media/infrastructure/s3-media.store', () => ({ S3MediaStore: jest.fn() }));
jest.mock('../../modules/media/infrastructure/sharp-image.processor', () => ({
  SharpImageProcessor: jest.fn(),
}));
jest.mock('./import-products', () => ({
  assertLocalImportTarget: jest.fn(),
  importProducts: jest.fn(),
}));
const env = { ...process.env };
afterEach(() => {
  process.env = { ...env };
  process.exitCode = 0;
  jest.restoreAllMocks();
});
test.each([true, false])(
  'entry passes explicit apply flag and releases DB resources apply=%s',
  async (apply) => {
    jest.resetModules();
    process.env.DATABASE_URL = 'local';
    process.env.LEGACY_EXPORT_FILE = 'export.json';
    if (apply) process.env.APPLY_LEGACY_IMPORT = 'yes';
    else delete process.env.APPLY_LEGACY_IMPORT;
    const { importProducts } = await import('./import-products');
    jest.mocked(importProducts).mockImplementation(async (_, port, flag) => {
      expect(flag).toBe(apply);
      expect(await port.exists('1')).toBe(false);
      await port.upload({ buffer: Buffer.from('x'), mimetype: 'image/jpeg' });
      await port.save({} as never, '1');
      return {} as never;
    });
    const log = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const { DatabaseService } = await import('../database.service');
    await import('./import-products-main');
    await new Promise((resolve) => setImmediate(resolve));
    expect(log).toHaveBeenCalledWith('{}\n');
    const db = jest.mocked(DatabaseService).mock.results[0]?.value as { $disconnect: jest.Mock };
    expect(db.$disconnect).toHaveBeenCalled();
  },
);
test('missing export path fails safely before opening a database', async () => {
  jest.resetModules();
  delete process.env.DATABASE_URL;
  delete process.env.LEGACY_EXPORT_FILE;
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const { assertLocalImportTarget } = await import('./import-products');
  await import('./import-products-main');
  await new Promise((resolve) => setImmediate(resolve));
  expect(assertLocalImportTarget).toHaveBeenCalledWith('');
  expect(error).toHaveBeenCalled();
  expect(process.exitCode).toBe(1);
});
