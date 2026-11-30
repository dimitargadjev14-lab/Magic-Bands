import { backupDatabase } from './backup';
import { probeStore } from './probe';
import { runOperation } from './run';
jest.mock('./backup', () => ({ backupDatabase: jest.fn() }));
jest.mock('./probe', () => ({ probeStore: jest.fn() }));
afterEach(() => {
  jest.restoreAllMocks();
  process.exitCode = 0;
});
test('reports only safe success metadata', async () => {
  const log = jest.spyOn(process.stdout, 'write').mockReturnValue(true);
  jest.mocked(backupDatabase).mockResolvedValue({ key: 'key', bytes: 42, sha256: 'hash' });
  expect(await runOperation({ OPERATION: 'backup' })).toBe(0);
  expect(log).toHaveBeenCalledWith(
    JSON.stringify({ event: 'backup_verified', key: 'key', bytes: 42, sha256: 'hash' }) + '\n',
  );
  expect(await runOperation({ OPERATION: 'probe' })).toBe(0);
  expect(probeStore).toHaveBeenCalled();
});
test('never logs errors containing credentials and fails unknown operations', async () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  jest
    .mocked(backupDatabase)
    .mockRejectedValue(new Error('postgresql://secret customer@example.test'));
  expect(await runOperation({ OPERATION: 'backup' })).toBe(1);
  expect(await runOperation({ OPERATION: 'unknown' })).toBe(1);
  expect(error.mock.calls).toEqual([
    [JSON.stringify({ event: 'operations_failed' })],
    [JSON.stringify({ event: 'operations_failed' })],
  ]);
});
test('entry exits with operation result', async () => {
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  delete process.env.OPERATION;
  await import('./main');
  await Promise.resolve();
  expect(process.exitCode).toBe(1);
  expect(error).toHaveBeenCalled();
});
