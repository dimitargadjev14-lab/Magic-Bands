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
  expect(runtimeConfig({ DATABASE_URL: 'db', BIND_HOST: '::' }).host).toBe('::');
  expect(runtimeConfig({ DATABASE_URL: 'db', BIND_HOST: '0.0.0.0' }).host).toBe('0.0.0.0');
  expect(() => runtimeConfig({ DATABASE_URL: 'db', BIND_HOST: '*' })).toThrow('BIND_HOST');
});

test('staging preserves hosted HTTPS and mail checks with a production Node process', () => {
  const env = { NODE_ENV: 'production', APP_ENV: 'staging', DATABASE_URL: 'db' };
  expect(() => runtimeConfig(env)).toThrow('HTTPS');
  expect(() => runtimeConfig({ ...env, WEB_ORIGIN: 'https://stage.example' })).toThrow('SMTP');
  expect(
    runtimeConfig({
      ...env,
      WEB_ORIGIN: 'https://stage.example',
      SMTP_URL: 'smtps://mail.example',
      MAIL_FROM: 'stage@example.test',
    }),
  ).toHaveProperty('port', 4100);
});
test('capture mail is limited to the approved private staging service', () => {
  const env = {
    APP_ENV: 'staging',
    DATABASE_URL: 'db',
    WEB_ORIGIN: 'https://stage.example',
    MAIL_MODE: 'capture',
    SMTP_URL: 'smtp://mailpit.railway.internal:1025',
    MAIL_FROM: 'stage@magic.test',
  };
  expect(runtimeConfig(env)).toHaveProperty('port', 4100);
  for (const change of [
    { APP_ENV: 'production' },
    { SMTP_URL: 'smtp://external.example:1025' },
    { MAIL_FROM: '' },
    { MAIL_MODE: 'unknown' },
  ])
    expect(() => runtimeConfig({ ...env, ...change })).toThrow();
  expect(
    runtimeConfig({ ...env, MAIL_MODE: 'smtp', SMTP_URL: 'smtps://mail.example' }),
  ).toHaveProperty('port', 4100);
});

test('hosted Resend requires a key and sender and does not require SMTP', () => {
  const env = {
    APP_ENV: 'staging',
    DATABASE_URL: 'db',
    WEB_ORIGIN: 'https://shop.example',
    MAIL_MODE: 'resend',
  };
  expect(() => runtimeConfig(env)).toThrow('RESEND_API_KEY');
  expect(() => runtimeConfig({ ...env, RESEND_API_KEY: 'key' })).toThrow('MAIL_FROM');
  expect(() =>
    runtimeConfig({ ...env, RESEND_API_KEY: ' ', MAIL_FROM: 'sender@example.test' }),
  ).toThrow();
  expect(
    runtimeConfig({ ...env, RESEND_API_KEY: 'key', MAIL_FROM: 'sender@example.test' }),
  ).toHaveProperty('port', 4100);
});
