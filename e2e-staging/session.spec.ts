import { expect, test } from '@playwright/test';

test('reviewer session survives shop 401s and navigation without cached Basic credentials', async ({
  browser,
}) => {
  const authenticated = await browser.newContext({
    baseURL: 'http://localhost:3100',
    httpCredentials: { username: 'reviewer', password: 'isolated-e2e-staging-access-password' },
  });
  const response = await authenticated.request.get('/account');
  expect(response.status()).toBe(200);
  const storageState = await authenticated.storageState();
  await authenticated.close();
  // A fresh browser context has the staging cookie but no HTTP authentication cache.
  const context = await browser.newContext({ baseURL: 'http://localhost:3100', storageState });
  try {
    const page = await context.newPage();
    const challenges: string[] = [];
    page.on('response', (res) => {
      if (res.headers()['www-authenticate']) challenges.push(new URL(res.url()).pathname);
    });
    for (const path of ['/account', '/', '/cart', '/checkout', '/account']) {
      expect((await page.goto(path))?.status()).toBe(200);
    }
    const anonymousShop = await context.request.get('/api/identity/me');
    expect(anonymousShop.status()).toBe(401);
    expect(anonymousShop.headers()['www-authenticate']).toBeUndefined();
    expect((await context.request.get('/api/products')).status()).toBe(200);
    expect((await page.goto('/test-mail'))?.status()).toBe(200);
    await expect(page.getByRole('textbox', { name: 'Search', exact: true })).toBeVisible();
    expect(challenges).toEqual([]);
    await context.clearCookies();
    expect((await context.request.get('/account')).status()).toBe(401);
  } finally {
    await context.close();
  }
});
