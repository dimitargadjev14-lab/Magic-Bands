import type { LoggerService } from '@nestjs/common';
import { SafeLogger } from './safe-logger';
afterEach(() => jest.restoreAllMocks());
test('does not serialize secret-bearing arguments, stack traces, URLs or objects', () => {
  const log = jest.spyOn(process.stdout, 'write').mockReturnValue(true);
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const logger: LoggerService = new SafeLogger();
  const canary = {
    email: 'private@example.test',
    password: 'secret',
    toJSON: () => {
      throw new Error('Must not serialize');
    },
  };
  logger.log(canary, 'postgresql://user:password@db');
  logger.error(new Error('secret token'), 'stack with credentials', canary);
  logger.warn(canary);
  logger.warn('Order worker will retry');
  expect(log.mock.calls).toEqual([[JSON.stringify({ event: 'application_info' }) + '\n']]);
  expect(error.mock.calls).toEqual([[JSON.stringify({ event: 'application_error' })]]);
  expect(warn.mock.calls).toEqual([
    [JSON.stringify({ event: 'application_warning' })],
    [JSON.stringify({ event: 'order_worker_retry' })],
  ]);
});
