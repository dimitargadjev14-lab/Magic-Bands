import { expect, test } from '@playwright/test';

test('@seo public discovery, private noindex and bilingual missing-page recovery', async ({
  page,
  request,
}) => {
  const robots = await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain('Disallow: /');
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  const xml = await sitemap.text();
  expect(xml).toContain('/products/00000000-0000-4000-8000-000000000001');
  for (const privatePath of ['/account', '/admin', '/cart', '/checkout']) {
    expect(xml).not.toContain(privatePath);
    await page.goto(privatePath);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  }
  const missing = await page.goto('/missing-page-seo-check');
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Страницата не е намерена' })).toBeVisible();
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to the store' }).click();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'http://localhost:3100',
  );
  await page.goto('/products/00000000-0000-4000-8000-000000000001');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'http://localhost:3100/products/00000000-0000-4000-8000-000000000001',
  );
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
    'content',
    'http://localhost:3100/products/00000000-0000-4000-8000-000000000001',
  );
});
