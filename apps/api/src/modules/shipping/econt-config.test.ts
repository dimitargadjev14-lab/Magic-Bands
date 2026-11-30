import { econtConfig } from './infrastructure/econt-config';

test('demo is explicit, uses official public credentials and never uses merchant personal data', () => {
  expect(econtConfig({})).toMatchObject({
    mode: 'demo',
    baseUrl: 'https://demo.econt.com/ee/services/',
    senderOfficeCode: '1171',
    sender: { name: 'Тест Подател', phones: ['0888888888'] },
  });
  expect(econtConfig({ ECONT_MODE: 'demo', ECONT_USERNAME: 'merchant' }).username).toBe('iasp-dev');
  expect(() => econtConfig({ APP_ENV: 'production' })).toThrow('ECONT_MODE_INVALID');
  expect(() => econtConfig({ ECONT_MODE: 'unknown' })).toThrow('ECONT_MODE_INVALID');
});

test('production requires complete server configuration and does not expose validation inputs', () => {
  expect(() => econtConfig({ ECONT_MODE: 'production' })).toThrow('ECONT_CONFIGURATION_REQUIRED');
  const config = {
    ECONT_MODE: 'production',
    ECONT_USERNAME: 'merchant',
    ECONT_PASSWORD: 'test-password',
    ECONT_SENDER_NAME: 'Test Merchant',
    ECONT_SENDER_PHONE: '+359888123456',
    ECONT_SENDER_OFFICE_CODE: '1171',
  };
  expect(econtConfig(config)).toEqual({
    mode: 'production',
    baseUrl: 'https://ee.econt.com/services/',
    username: 'merchant',
    password: 'test-password',
    sender: { name: 'Test Merchant', phones: ['+359888123456'] },
    senderOfficeCode: '1171',
  });
  expect(() => econtConfig({ ...config, ECONT_SENDER_PHONE: 'invalid' })).toThrow(
    'ECONT_CONFIGURATION_REQUIRED',
  );
});
test('staging allows demo and rejects live shipping even with supplied credentials', () => {
  expect(econtConfig({ APP_ENV: 'staging', ECONT_MODE: 'demo' }).mode).toBe('demo');
  expect(() => econtConfig({ APP_ENV: 'staging', ECONT_MODE: 'production' })).toThrow(
    'STAGING_REQUIRES_DEMO_ECONT',
  );
});
