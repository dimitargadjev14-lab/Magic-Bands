import { expect, test } from '@playwright/test';

test('@api-proxy browser stays same-origin; reads, errors, CSRF and sitemap survive proxying', async ({
  page,
  request,
}) => {
  const backendRequests: string[] = [];
  page.on('request', (entry) => {
    if (new URL(entry.url()).port === '4100') backendRequests.push(entry.url());
  });
  const products = page.waitForResponse('**/api/products');
  await page.goto('/');
  expect((await products).ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
  expect(backendRequests).toEqual([]);
  expect((await request.get('/api/health/ready')).status()).toBe(200);
  expect((await request.get('/api/does-not-exist')).status()).toBe(404);
  expect((await request.post('/api/auth/logout')).status()).toBe(403);
  expect(
    (
      await request.post('/api/auth/logout', {
        headers: { Origin: 'https://untrusted.example', 'X-Forwarded-Host': 'localhost:3100' },
      })
    ).status(),
  ).toBe(403);
  const logout = await request.post('/api/auth/logout', {
    headers: { Origin: 'http://localhost:3100' },
  });
  expect(logout.ok()).toBe(true);
  expect(logout.headers()['set-cookie']).toContain('HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain('/products/00000000-0000-4000-8000-000000000001');
});
