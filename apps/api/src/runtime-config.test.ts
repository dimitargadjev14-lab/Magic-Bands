import { runtimeConfig } from './runtime-config';
test('uses local defaults and explicit configuration', () => {
  expect(runtimeConfig({ DATABASE_URL: 'db' })).toEqual({
    port: 4100,
    origin: 'http://localhost:3100',
  });
  expect(
    runtimeConfig({ DATABASE_URL: 'db', PORT: '4200', WEB_ORIGIN: 'https://shop.example' }),
  ).toEqual({ port: 4200, origin: 'https://shop.example' });
});
test.each(['abc', '0', '65536', '1.5'])('rejects invalid port %s', (PORT) => {
  expect(() => runtimeConfig({ DATABASE_URL: 'db', PORT })).toThrow('Invalid PORT');
});
test('rejects invalid origin and absent database', () => {
  expect(() => runtimeConfig({ DATABASE_URL: 'db', WEB_ORIGIN: '*' })).toThrow(
    'Invalid WEB_ORIGIN',
  );
  expect(() => runtimeConfig({})).toThrow('DATABASE_URL');
});
