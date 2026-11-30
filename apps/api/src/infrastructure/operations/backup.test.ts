import { execFileSync } from 'node:child_process';
import { createDecipheriv } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { backupDatabase } from './backup';
jest.mock('node:child_process', () => ({ execFileSync: jest.fn() }));
jest.mock('node:fs', () => ({
  mkdtempSync: jest.fn(),
  readFileSync: jest.fn(),
  rmSync: jest.fn(),
  statSync: jest.fn(),
}));
const env = {
  APP_ENV: 'staging',
  DATABASE_URL: 'postgresql://magic:secret@postgres:5433/magic_bands_staging',
  BACKUP_ENDPOINT: 'https://r2.example.test',
  BACKUP_BUCKET: 'private',
  BACKUP_ACCESS_KEY: 'key',
  BACKUP_SECRET_KEY: 'secret',
  BACKUP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  PATH: '/bin',
};
let body: Buffer;
let key: string;
beforeEach(() => {
  jest.mocked(mkdtempSync).mockReturnValue('/tmp/unit-backup');
  jest.mocked(readFileSync).mockReturnValue(Buffer.from('PGDMP private customer data'));
  jest.mocked(statSync).mockReturnValue({ size: 100 } as never);
  jest.mocked(execFileSync).mockReturnValue(Buffer.alloc(0));
  jest.spyOn(S3Client.prototype, 'destroy').mockImplementation(() => undefined);
  jest.spyOn(S3Client.prototype, 'send').mockImplementation((async (command: unknown) => {
    if (command instanceof PutObjectCommand) {
      body = command.input.Body as Buffer;
      key = command.input.Key as string;
      return {};
    }
    expect(command).toBeInstanceOf(GetObjectCommand);
    return { Body: { transformToByteArray: async () => body } };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());
test('encrypts a portable dump, reads back its hash and removes local plaintext', async () => {
  const result = await backupDatabase(env);
  expect(key).toMatch(/^backups\/staging\/\d{4}-\d{2}-\d{2}\/.+\.dump.enc$/);
  expect(result.key).toBe(key);
  expect(body.includes(Buffer.from('private customer'))).toBe(false);
  const decipher = createDecipheriv(
    'aes-256-gcm',
    Buffer.from(env.BACKUP_ENCRYPTION_KEY, 'base64'),
    body.subarray(5, 17),
  );
  decipher.setAuthTag(body.subarray(17, 33));
  expect(Buffer.concat([decipher.update(body.subarray(33)), decipher.final()]).toString()).toBe(
    'PGDMP private customer data',
  );
  expect(execFileSync).toHaveBeenCalledWith(
    'pg_dump',
    expect.not.arrayContaining([env.DATABASE_URL]),
    expect.objectContaining({
      env: expect.objectContaining({ PGPASSWORD: 'secret', PGPORT: '5433' }),
    }),
  );
  expect(rmSync).toHaveBeenCalledWith('/tmp/unit-backup', { recursive: true, force: true });
  expect(S3Client.prototype.destroy).toHaveBeenCalled();
});
test('defaults the database port without putting credentials in arguments', async () => {
  await backupDatabase({ ...env, DATABASE_URL: env.DATABASE_URL.replace(':5433', '') });
  expect(execFileSync).toHaveBeenCalledWith(
    'pg_dump',
    expect.any(Array),
    expect.objectContaining({ env: expect.objectContaining({ PGPORT: '5432' }) }),
  );
});
test.each(['postgresql://magic:p@db/production', 'https://db/magic_bands_staging'])(
  'rejects an unsafe source %s',
  async (url) => {
    await expect(backupDatabase({ ...env, DATABASE_URL: url })).rejects.toThrow(
      'BACKUP_REQUIRES_STAGING_DATABASE',
    );
    expect(execFileSync).not.toHaveBeenCalled();
  },
);
test('rejects non-staging config', async () => {
  await expect(backupDatabase({ ...env, APP_ENV: 'production' })).rejects.toThrow();
});
test.each(['missing', 'corrupt', 'upload'])(
  'fails closed and cleans up when remote backup is %s',
  async (mode) => {
    jest.spyOn(S3Client.prototype, 'send').mockImplementation((async () => {
      if (mode === 'upload') throw new Error('secret');
      return mode === 'missing'
        ? {}
        : { Body: { transformToByteArray: async () => Buffer.from('corrupt') } };
    }) as never);
    await expect(backupDatabase(env)).rejects.toThrow();
    expect(rmSync).toHaveBeenCalled();
  },
);
test.each(['dump', 'size', 'format'])('rejects %s failure before uploading', async (mode) => {
  if (mode === 'dump')
    jest.mocked(execFileSync).mockImplementation(() => {
      throw new Error('secret');
    });
  if (mode === 'size') jest.mocked(statSync).mockReturnValue({ size: 65 * 1024 * 1024 } as never);
  if (mode === 'format') jest.mocked(readFileSync).mockReturnValue(Buffer.from('not a dump'));
  await expect(backupDatabase(env)).rejects.toThrow();
  expect(S3Client.prototype.send).not.toHaveBeenCalled();
  expect(rmSync).toHaveBeenCalled();
});
