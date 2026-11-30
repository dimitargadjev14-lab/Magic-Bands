import { expect, test } from '@playwright/test';

test('staging rejects unauthenticated and incorrect access to pages and API', async ({
  request,
}) => {
  expect((await request.get('/health/live')).status()).toBe(204);
  for (const path of ['/', '/account', '/api/products', '/api/health/ready']) {
    const response = await request.get(path);
    expect(response.status()).toBe(401);
    expect(response.headers()['www-authenticate']).toContain('Basic');
    expect(response.headers()['cache-control']).toBe('no-store');
  }
  const wrong = await request.get('/api/products', {
    headers: { authorization: 'Basic ' + Buffer.from('reviewer:wrong').toString('base64') },
  });
  expect(wrong.status()).toBe(401);
  expect((await request.post('/health/live')).status()).toBe(401);
});

test('authorized reviewer can load the account screen and same-origin API without indexing', async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: 'http://localhost:3100',
    httpCredentials: { username: 'reviewer', password: 'isolated-e2e-staging-access-password' },
  });
  try {
    const page = await context.newPage();
    const response = await page.goto('/account');
    expect(response?.headers()['x-robots-tag']).toBe('noindex, nofollow');
    await expect(page.getByLabel('Имейл', { exact: true })).toBeVisible();
    const products = await context.request.get('/api/products');
    expect(products.ok()).toBe(true);
    expect(await products.json()).toEqual(expect.any(Array));
  } finally {
    await context.close();
  }
});
