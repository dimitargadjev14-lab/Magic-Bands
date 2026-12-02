import { NextRequest } from 'next/server';
import { proxy } from '../../../proxy';
import { previewSession } from './preview-client';
jest.mock('./preview-client');
const original = { ...process.env };
beforeEach(() => {
  process.env.STAGING_ACCESS_MODE = 'accounts';
  jest.mocked(previewSession).mockResolvedValue(false);
});
afterEach(() => {
  process.env = { ...original };
});
const request = (path: string, method = 'GET') =>
  new NextRequest('https://shop.test' + path, {
    method,
    headers: {
      authorization: 'Basic old-reviewer',
      cookie: 'magic_session=test; magic_staging_access=old',
      'x-magic-preview': 'spoofed',
    },
  });
test('legacy mode remains available for rollback', async () => {
  delete process.env.STAGING_ACCESS_MODE;
  process.env.APP_ENV = 'staging';
  expect((await proxy(request('/'))).status).toBe(401);
});
test('public resources and authentication work without Basic prompts', async () => {
  for (const path of ['/health/live', '/_next/static/chunk.js', '/api/identity/me']) {
    const result = await proxy(request(path));
    expect(result.headers.get('x-middleware-next')).toBe('1');
    expect(result.headers.get('x-middleware-request-x-magic-preview')).toBeNull();
    expect(result.headers.get('x-middleware-request-authorization')).toBeNull();
  }
  for (const path of [
    '/api/auth/login',
    '/api/auth/logout',
    '/api/auth/request-reset',
    '/api/auth/request-verification',
    '/api/auth/reset',
    '/api/auth/verify',
  ])
    expect((await proxy(request(path, 'POST'))).headers.get('x-middleware-next')).toBe('1');
  expect(previewSession).not.toHaveBeenCalled();
});
test('anonymous deep links rewrite to landing; account retains reset parameters and public shell', async () => {
  for (const path of [
    '/',
    '/admin',
    '/products/id',
    '/preview',
    '/account/orders',
    '/cart',
    '/checkout',
  ]) {
    const response = await proxy(request(path));
    expect(response.headers.get('x-middleware-rewrite')).toBe('https://shop.test/preview');
    expect(response.headers.get('x-middleware-request-x-magic-preview')).toBe('1');
    expect(response.headers.get('www-authenticate')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
  }
  const response = await proxy(request('/account?mode=reset&token=secret'));
  expect(response.headers.get('x-middleware-next')).toBe('1');
  expect(response.headers.get('x-middleware-request-x-magic-preview')).toBe('1');
});
test('API, image optimization, sitemap, mailbox and writes require the account session', async () => {
  for (const path of [
    '/api/products',
    '/api/media/id',
    '/api/admin/overview',
    '/api/health/ready',
    '/test-mail',
    '/test-mail/api/v1/messages',
    '/_next/image?url=/api/media/id',
    '/sitemap.xml',
  ]) {
    const response = await proxy(request(path));
    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toBeNull();
  }
  expect((await proxy(request('/', 'POST'))).status).toBe(401);
  expect((await proxy(request('/api/auth/register', 'POST'))).status).toBe(401);
});
test('live allowed session grants access; revocation and outages fail closed', async () => {
  jest.mocked(previewSession).mockResolvedValueOnce(true);
  const response = await proxy(request('/admin'));
  expect(response.headers.get('x-middleware-next')).toBe('1');
  expect(response.headers.get('x-middleware-request-x-magic-preview')).toBeNull();
  expect(previewSession).toHaveBeenCalledWith('test');
  jest.mocked(previewSession).mockRejectedValueOnce(new Error('offline'));
  expect((await proxy(request('/admin'))).status).toBe(503);
  expect((await proxy(new NextRequest('https://shop.test/api/products'))).status).toBe(401);
  expect(previewSession).toHaveBeenLastCalledWith(undefined);
});
