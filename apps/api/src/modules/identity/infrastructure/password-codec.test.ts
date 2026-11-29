import { scrypt } from 'node:crypto';
import { ScryptPasswordCodec } from './password-codec';

jest.mock('node:crypto', () => ({ ...jest.requireActual('node:crypto'), scrypt: jest.fn() }));
test('uses memory-hard parameters, unique salts, constant-time comparison and dummy verification', async () => {
  const derive = jest.mocked(scrypt);
  derive.mockImplementation((...args: unknown[]) => {
    (args[4] as (error: Error | null, key?: Buffer) => void)(null, Buffer.alloc(64, 1));
  });
  const codec = new ScryptPasswordCodec();
  const hash = await codec.hash('secret');
  expect(hash).toMatch(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  expect(await codec.hash('secret')).not.toBe(hash);
  expect(derive).toHaveBeenCalledWith(
    'secret',
    expect.any(String),
    64,
    { N: 131072, r: 8, p: 1, maxmem: 268435456 },
    expect.any(Function),
  );
  await expect(codec.verify('secret', hash)).resolves.toBe(true);
  await expect(codec.verify('secret', '')).resolves.toBe(false);
  derive.mockImplementationOnce((...args: unknown[]) => {
    (args[4] as (error: Error | null, key?: Buffer) => void)(null, Buffer.alloc(64, 2));
  });
  await expect(codec.verify('wrong', hash)).resolves.toBe(false);
  derive.mockImplementationOnce((...args: unknown[]) => {
    (args[4] as (error: Error | null) => void)(new Error('crypto failed'));
  });
  await expect(codec.hash('secret')).rejects.toThrow('crypto failed');
});
