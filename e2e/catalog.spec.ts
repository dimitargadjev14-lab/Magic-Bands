import { expect, test } from '@playwright/test';

test('@catalog-real-database product travels from PostgreSQL through API and state to UI', async ({
  page,
  request,
}) => {
  const response = await request.get('http://localhost:4100/products');
  expect(response.ok()).toBe(true);
  expect(await response.json()).toContainEqual({
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Лилава гривна',
    priceCents: 120,
    currency: 'EUR',
    imageId: null,
    category: { bg: 'Гривни', en: 'Bracelets' },
    translations: { bg: 'Лилава гривна', en: 'Purple bracelet' },
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
  await expect(
    page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Лилава гривна' }) })
      .getByText(/1,20/),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
});
test('@catalog-filter local state filters and restores catalog without another request', async ({
  page,
}) => {
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/products')) requests++;
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
  await page.getByRole('searchbox').fill('несъществуваща');
  await expect(page.getByRole('status')).toHaveText('Няма намерени гривни.');
  await page.getByRole('searchbox').fill(' ЛИЛАВА ');
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
  expect(requests).toBe(1);
});
test('@catalog-recovery failed network request can be retried against the real API', async ({
  page,
}) => {
  await page.route('**/products', (route) => route.abort(), { times: 1 });
  await page.goto('/');
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Опитай отново' }).click();
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
});
test('@catalog-keyboard search is keyboard accessible without horizontal overflow', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
  await page.getByRole('link', { name: 'Magic bands' }).focus();
  await expect(page.getByRole('link', { name: 'Magic bands' })).toBeFocused();
  await page.getByRole('button', { name: 'Превключи на English' }).focus();
  await expect(page.getByRole('button', { name: 'Превключи на English' })).toBeFocused();
  // WebKit follows the OS preference that may skip links during Tab navigation.
  await page.getByRole('link', { name: 'Разгледай колекцията' }).focus();
  await expect(page.getByRole('link', { name: 'Разгледай колекцията' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('searchbox', { name: 'Търси гривна' })).toBeFocused();
  await page.keyboard.type('no-matching-keyboard-product-761af2');
  await expect(page.getByRole('status')).toHaveText('Няма намерени гривни.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
