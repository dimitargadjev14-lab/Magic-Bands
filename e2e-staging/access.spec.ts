import { expect, test } from '@playwright/test';

test('staging rejects unauthenticated and incorrect access to pages and API', async ({
  request,
}) => {
  expect((await request.get('/health/live')).status()).toBe(204);
  for (const path of [
    '/',
    '/account',
    '/api/products',
    '/api/health/ready',
    '/test-mail',
    '/test-mail/',
    '/test-mail/api/v1/messages',
  ]) {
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

test('test mailbox root loads with either slash form and its assets/API stay protected', async ({
  browser,
  request,
}) => {
  const context = await browser.newContext({
    baseURL: 'http://localhost:3100',
    httpCredentials: { username: 'reviewer', password: 'isolated-e2e-staging-access-password' },
  });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.name));
    for (const path of ['/test-mail', '/test-mail/']) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(/Mailpit/);
      await expect(page.getByRole('textbox', { name: 'Search', exact: true })).toBeVisible();
      const messages = await context.request.get('/test-mail/api/v1/messages');
      expect(messages.status()).toBe(200);
      expect((await messages.json()).messages).toEqual(expect.any(Array));
    }
    const assets = await page
      .locator('script[src], link[rel="stylesheet"]')
      .evaluateAll((elements) =>
        elements.map((el) => el.getAttribute('src') ?? el.getAttribute('href')),
      );
    expect(assets.length).toBeGreaterThan(0);
    for (const path of assets) {
      expect(path).toMatch(/^\/test-mail\//);
      if (!path) throw new Error('Missing mailbox asset');
      expect((await context.request.get(path)).status()).toBe(200);
      expect((await request.get(path)).status()).toBe(401);
    }
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
