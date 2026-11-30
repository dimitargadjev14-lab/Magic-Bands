import { runtimeConfig } from './runtime-config';
test('uses local defaults and explicit configuration', () => {
  expect(runtimeConfig({ DATABASE_URL: 'db' })).toEqual({
    port: 4100,
    host: '127.0.0.1',
    origin: 'http://localhost:3100',
  });
  expect(
    runtimeConfig({ DATABASE_URL: 'db', PORT: '4200', WEB_ORIGIN: 'https://shop.example' }),
  ).toEqual({ host: '127.0.0.1', port: 4200, origin: 'https://shop.example' });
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

test('production fails closed without explicit environment, HTTPS and TLS mail configuration', () => {
  const base = { DATABASE_URL: 'db', NODE_ENV: 'production' };
  expect(() => runtimeConfig(base)).toThrow('APP_ENV');
  expect(runtimeConfig({ ...base, APP_ENV: 'test' })).toHaveProperty('port', 4100);
  expect(() => runtimeConfig({ ...base, APP_ENV: 'production' })).toThrow('HTTPS');
  const prod = { ...base, APP_ENV: 'production', WEB_ORIGIN: 'https://shop.example' };
  expect(() => runtimeConfig(prod)).toThrow('SMTP_URL');
  expect(() => runtimeConfig({ ...prod, SMTP_URL: 'smtp://mail.example' })).toThrow('SMTP_URL');
  expect(() => runtimeConfig({ ...prod, SMTP_URL: 'smtps://mail.example' })).toThrow('MAIL_FROM');
  expect(
    runtimeConfig({ ...prod, SMTP_URL: 'smtps://mail.example', MAIL_FROM: 'store@example.test' }),
  ).toHaveProperty('origin', 'https://shop.example');
});

test('only explicit host enables container ingress', () => {
  expect(runtimeConfig({ DATABASE_URL: 'db', BIND_HOST: '0.0.0.0' }).host).toBe('0.0.0.0');
  expect(() => runtimeConfig({ DATABASE_URL: 'db', BIND_HOST: '*' })).toThrow('BIND_HOST');
});
