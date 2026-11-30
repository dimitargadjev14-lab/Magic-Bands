import { isHosted } from './deployment-env';
test.each([undefined, 'development', 'test', 'staging', 'production'])(
  'hosted security applies to %s',
  (APP_ENV) => {
    expect(isHosted({ APP_ENV })).toBe(APP_ENV === 'staging' || APP_ENV === 'production');
  },
);
