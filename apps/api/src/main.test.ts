jest.mock('./bootstrap', () => ({ bootstrap: jest.fn() }));
jest.mock('./runtime-config', () => ({
  runtimeConfig: () => ({ port: 4100, origin: 'http://local', host: '127.0.0.1' }),
}));
import { bootstrap } from './bootstrap';

afterEach(() => {
  process.exitCode = 0;
  jest.restoreAllMocks();
});
test('starts API from environment', async () => {
  jest.mocked(bootstrap).mockResolvedValue({} as never);
  await import('./main');
  expect(bootstrap).toHaveBeenCalledWith(4100, 'http://local', '127.0.0.1');
});
test('reports startup failure with nonzero exit', async () => {
  jest.resetModules();
  const module = await import('./bootstrap');
  jest
    .mocked(module.bootstrap)
    .mockRejectedValue(new Error('postgresql://private:password@db customer@example.test'));
  const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  await import('./main');
  await Promise.resolve();
  expect(process.exitCode).toBe(1);
  expect(error).toHaveBeenCalledWith(JSON.stringify({ event: 'startup_failed' }));
});
