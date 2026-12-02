import { NextRequest } from 'next/server';
import { stagingAccess } from './staging-access';
import { stagingProxy as proxy } from './staging-proxy';
import { GET } from '../../../app/health/live/route';

const original = { ...process.env };
afterEach(() => {
  process.env = { ...original };
});
const config = {
  APP_ENV: 'staging',
  STAGING_USERNAME: 'reviewer',
  STAGING_PASSWORD: 'a-long-staging-password-for-tests',
};
const auth = (password: string) =>
  'Basic ' + Buffer.from('reviewer:' + password).toString('base64');
test('only read-only liveness bypasses the staging gate', () => {
  Object.assign(process.env, config);
  for (const method of ['GET', 'HEAD'])
    expect(proxy(new NextRequest('https://stage.example/health/live', { method })).status).toBe(
      200,
    );
  expect(
    proxy(new NextRequest('https://stage.example/health/live', { method: 'POST' })).status,
  ).toBe(401);
  expect(GET().status).toBe(204);
  expect(GET().headers.get('cache-control')).toBe('no-store');
});
test('staging fails closed for missing configuration and incorrect credentials', () => {
  expect(stagingAccess(null, {})).toBe(true);
  for (const env of [
    { APP_ENV: 'staging' },
    { ...config, STAGING_PASSWORD: undefined },
    { ...config, STAGING_PASSWORD: 'short' },
  ])
    expect(stagingAccess(auth(config.STAGING_PASSWORD), env)).toBe(false);
  for (const value of [null, 'Bearer test', 'Basic !', auth('incorrect')])
    expect(stagingAccess(value, config)).toBe(false);
  expect(stagingAccess(auth(config.STAGING_PASSWORD), config)).toBe(true);
});
test('proxy protects API and pages without exposing staging credentials upstream', () => {
  Object.assign(process.env, config);
  const denied = proxy(new NextRequest('https://stage.example/api/products'));
  expect(denied.status).toBe(401);
  expect(denied.headers.get('www-authenticate')).toContain('Basic');
  expect(denied.headers.get('cache-control')).toBe('no-store');
  const allowed = proxy(
    new NextRequest('https://stage.example/api/products', {
      headers: { authorization: auth(config.STAGING_PASSWORD), cookie: 'magic_session=test' },
    }),
  );
  expect(allowed.status).toBe(200);
  expect(allowed.headers.get('x-robots-tag')).toBe('noindex, nofollow');
  expect(allowed.headers.get('x-middleware-request-authorization')).toBeNull();
  expect(allowed.headers.get('x-middleware-request-cookie')).toBe('magic_session=test');
  process.env.APP_ENV = 'production';
  expect(proxy(new NextRequest('https://shop.example/')).headers.get('x-middleware-next')).toBe(
    '1',
  );
});

test('staging session survives missing Basic auth, stays private and is never sent upstream', () => {
  Object.assign(process.env, config);
  const first = proxy(
    new NextRequest('https://stage.example/account', {
      headers: { authorization: auth(config.STAGING_PASSWORD) },
    }),
  );
  const cookie = first.cookies.get('magic_staging_access');
  if (!cookie) throw new Error('Missing staging cookie');
  expect(cookie).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 28800,
  });
  const next = proxy(
    new NextRequest('https://stage.example/api/identity/me', {
      headers: { cookie: `magic_staging_access=${cookie.value}; magic_session=customer` },
    }),
  );
  expect(next.status).toBe(200);
  expect(next.headers.get('www-authenticate')).toBeNull();
  expect(next.headers.get('set-cookie')).toBeNull();
  expect(next.headers.get('x-middleware-request-cookie')).toBe('magic_session=customer');
  const local = proxy(
    new NextRequest('http://localhost:3100/', {
      headers: { authorization: auth(config.STAGING_PASSWORD) },
    }),
  );
  expect(local.cookies.get('magic_staging_access')?.secure).toBe(false);
  expect(
    proxy(
      new NextRequest('https://stage.example/', {
        headers: { cookie: 'magic_staging_access=forged' },
      }),
    ).status,
  ).toBe(401);
});
