import { expect, test } from '../e2e/fixtures/test';
import { mailLink } from '../e2e/fixtures/mail';
import type { Page } from '@playwright/test';
const password = 'Admin fixture password 123';
async function login(page: Page, email: string, secret = password) {
  await page.goto('/account');
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.getByLabel(/Парола/).fill(secret);
  await page.locator('form button[type="submit"]').click();
}
async function logout(page: Page) {
  const completed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/auth/logout' &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Изход', exact: true }).click();
  expect((await completed).status()).toBe(201);
}
test('public construction page, BG/EN and deep-link/API protection without Basic challenge', async ({
  page,
  request,
}, info) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  expect(response?.headers()['www-authenticate']).toBeUndefined();
  expect(response?.headers()['cache-control']).toBe('no-store');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Подготвяме нещо хубаво');
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Good things');
  expect(new URL(page.url()).pathname).toBe('/');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Good things');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const path of ['/admin', '/checkout', '/cart', '/products/id']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Good things');
  }
  for (const path of [
    '/api/products',
    '/api/media/id',
    '/test-mail/',
    '/sitemap.xml',
    '/_next/image?url=/api/media/id&w=640&q=75',
  ]) {
    const res = await request.get(path, {
      headers: {
        Authorization: 'Basic ' + Buffer.from('reviewer:old-password').toString('base64'),
      },
    });
    expect(res.status()).toBe(401);
    expect(res.headers()['www-authenticate']).toBeUndefined();
  }
  expect((await request.get('http://localhost:4100/products')).status()).toBe(401);
  const denied = await request.post('/api/auth/login', {
    headers: { Origin: 'http://localhost:3100' },
    data: { email: `admin-${info.project.name}@example.test`, password },
  });
  expect(denied.status()).toBe(401);
  expect(denied.headers()['set-cookie']).toBeUndefined();
  expect(
    (
      await request.post('/api/auth/register', { data: { email: 'other@example.test', password } })
    ).status(),
  ).toBe(401);
});
test('allowed customer can preview but keeps customer permissions; expiry and logout close access', async ({
  page,
}, info) => {
  const email = `customer-${info.project.name}@example.test`;
  await login(page, email, 'incorrect password 123');
  await expect(page.locator('#notifications').getByRole('alert')).toBeVisible();
  await login(page, email);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await expect(page.getByText('Клиент', { exact: true })).toBeVisible();
  expect((await page.request.get('/api/admin/overview')).status()).toBe(403);
  await page.getByRole('link', { name: 'Към колекцията' }).click();
  await expect(page.locator('#catalog')).toBeVisible();
  const products = await (await page.request.get('/api/products')).json();
  expect(products.length).toBeGreaterThan(0);
  expect((await page.goto('/products/' + products[0].id))?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).not.toContainText('Подготвяме');
  await page.request.post('http://localhost:4100/__test/expire-session', {
    headers: { 'X-Magic-Test': 'isolated-local-e2e' },
  });
  expect((await page.request.get('/api/products')).status()).toBe(401);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Подготвяме');
  await login(page, email);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await logout(page);
  expect((await page.request.get('/api/products')).status()).toBe(401);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Подготвяме');
});
test('second allowed profile keeps admin access and mailbox; login can recover from network failure', async ({
  page,
}, info) => {
  const email = `superadmin-${info.project.name}@example.test`;
  await page.route('**/api/auth/login', (route) => route.abort(), { times: 1 });
  await login(page, email);
  await expect(page.locator('#notifications').getByRole('alert')).toBeVisible();
  await login(page, email);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  expect((await page.request.get('/api/admin/overview')).status()).toBe(200);
  expect((await page.goto('/test-mail/'))?.status()).toBe(200);
  await expect(page).toHaveTitle(/Mailpit/);
  await page.goto('/account');
  await logout(page);
  expect((await page.request.get('/test-mail/')).status()).toBe(401);
});
test('allowed account can reset through captured mail without opening registration', async ({
  page,
  request,
}, info) => {
  const email = `customer-${info.project.name}@example.test`;
  await page.goto('/account');
  await expect(page.getByRole('button', { name: 'Регистрация', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Забравена парола', exact: true }).click();
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByRole('status')).toContainText('Ако има профил');
  await page.goto(await mailLink(request, email, 'reset'));
  await page.getByLabel(/Парола/).fill('replacement password 456');
  await page.getByRole('button', { name: 'Потвърди', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Готово');
  await login(page, email, 'replacement password 456');
  await expect(page.getByText(email, { exact: true })).toBeVisible();
});
