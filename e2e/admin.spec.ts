import { expect, test } from './fixtures/test';
import type { Page } from '@playwright/test';

async function login(page: Page, email: string) {
  await page.goto('/account');
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.getByLabel(/Парола/).fill('Admin fixture password 123');
  await page.locator('form').locator('button[type="submit"]').click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
}
async function applyRole(page: Page) {
  const response = page.waitForResponse(
    (response) =>
      response.url().includes('/identity/roles/') && response.request().method() === 'PATCH',
  );
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Приложи', exact: true }).click();
  expect((await response).status()).toBe(200);
  await expect(page.getByText('Промяната е запазена.')).toBeVisible();
}
test('@admin-roles permissions, role changes, audit and revocation apply to existing sessions', async ({
  page,
  browser,
}, info) => {
  const customerEmail = 'customer-' + info.project.name + '@example.test';
  const ownerEmail = 'superadmin-' + info.project.name + '@example.test';
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Нямаш достъп до тази страница' })).toBeVisible();
  expect((await page.request.get('http://localhost:4100/admin/overview')).status()).toBe(401);
  const memberContext = await browser.newContext({ baseURL: 'http://localhost:3100' });
  const member = await memberContext.newPage();
  try {
    await login(member, customerEmail);
    await member.goto('/admin');
    await expect(
      member.getByRole('heading', { name: 'Нямаш достъп до тази страница' }),
    ).toBeVisible();
    expect((await member.request.get('http://localhost:4100/admin/overview')).status()).toBe(403);
    await login(page, ownerEmail);
    await page.getByRole('link', { name: 'Администрация', exact: true }).click();
    await expect(page.getByText('Общо продукти')).toBeVisible();
    await page.getByRole('link', { name: 'Профили и роли', exact: true }).click();
    await page.getByLabel('Търси по имейл').fill(customerEmail);
    const role = page.getByLabel('Роля за ' + customerEmail);
    await role.selectOption('admin');
    await applyRole(page);
    await member.reload();
    await expect(member.getByText('Общо продукти')).toBeVisible();
    await expect(member.getByRole('link', { name: 'Настройки', exact: true })).toHaveCount(0);
    expect((await member.request.get('http://localhost:4100/admin/accounts')).status()).toBe(403);
    await member.goto('/admin/settings');
    await expect(
      member.getByRole('heading', { name: 'Нямаш достъп до тази страница' }),
    ).toBeVisible();
    await role.selectOption('customer');
    await applyRole(page);
    expect((await member.request.get('http://localhost:4100/admin/overview')).status()).toBe(403);
    await member.goto('/admin');
    await expect(
      member.getByRole('heading', { name: 'Нямаш достъп до тази страница' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'История на правата', exact: true }).click();
    const rows = page.getByRole('row').filter({ hasText: customerEmail });
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText(ownerEmail);
    await expect(rows.first()).toContainText('Администратор → Клиент');
  } finally {
    await memberContext.close();
  }
});
test('@admin-settings authorized email save updates public footer and language switches preserve draft and URL', async ({
  page,
}, info) => {
  await login(page, 'admin-' + info.project.name + '@example.test');
  await page.goto('/admin/settings');
  await expect(page.getByRole('heading', { name: 'Нямаш достъп до тази страница' })).toBeVisible();
  expect(
    (
      await page.request.patch('http://localhost:4100/admin/settings', {
        headers: { Origin: 'http://localhost:3100' },
        data: { contactEmail: 'bad@example.test' },
      })
    ).status(),
  ).toBe(403);
  await page.goto('/account');
  await page.getByRole('button', { name: 'Изход', exact: true }).click();
  await expect(page.getByLabel('Имейл', { exact: true })).toBeVisible();
  await login(page, 'superadmin-' + info.project.name + '@example.test');
  await page.goto('/admin/settings');
  await page.getByLabel('Публичен имейл за контакт').fill('support@example.test');
  const url = page.url();
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByLabel('Public contact email')).toHaveValue('support@example.test');
  expect(page.url()).toBe(url);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('The change was saved.')).toBeVisible();
  await expect(
    page.getByRole('contentinfo').getByRole('link', { name: /support@example.test/ }),
  ).toHaveAttribute('href', 'mailto:support@example.test');
  await page.screenshot({ path: info.outputPath('administration-settings.png'), fullPage: true });
  await page.getByRole('link', { name: 'Back to store', exact: true }).click();
  await expect(
    page.getByRole('contentinfo').getByRole('link', { name: /support@example.test/ }),
  ).toBeVisible();
  expect(await (await page.request.get('http://localhost:4100/store-settings')).json()).toEqual({
    contactEmail: 'support@example.test',
  });
});

test('@last-superadmin final active owner cannot remove their role through UI or API', async ({
  page,
}, info) => {
  const email = 'superadmin-' + info.project.name + '@example.test';
  await login(page, email);
  expect(
    (
      await page.request.post('http://localhost:4100/__test/last-owner', {
        headers: { 'X-Magic-Test': 'isolated-local-e2e' },
      })
    ).ok(),
  ).toBe(true);
  const profile = await (await page.request.get('http://localhost:4100/identity/me')).json();
  await page.goto('/admin/accounts');
  await page.getByLabel('Търси по имейл').fill(email);
  await page.getByLabel('Роля за ' + email).selectOption('customer');
  const result = page.waitForResponse(
    (r) => r.url().includes('/identity/roles/') && r.request().method() === 'PATCH',
  );
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Приложи', exact: true }).click();
  expect((await result).status()).toBe(409);
  await expect(page.locator('#notifications').getByRole('alert')).toBeVisible();
  expect(
    (
      await page.request.patch('http://localhost:4100/identity/roles/' + profile.id, {
        headers: { Origin: 'http://localhost:3100' },
        data: { role: 'admin' },
      })
    ).status(),
  ).toBe(409);
  expect((await (await page.request.get('http://localhost:4100/identity/me')).json()).role).toBe(
    'superadmin',
  );
});
