import { mailLink } from './fixtures/mail';
import { scenarioId } from './fixtures/test';
import { expect, test } from './fixtures/test';
import type { Page } from '@playwright/test';

async function fill(page: Page, email: string, password: string) {
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.getByLabel(/Парола/).fill(password);
  await page.getByRole('button', { name: 'Покажи паролата', exact: true }).click();
  await expect(page.getByLabel(/Парола/)).toHaveAttribute('type', 'text');
  await expect(page.getByLabel(/Парола/)).toHaveValue(password);
  await page.getByRole('button', { name: 'Скрий паролата', exact: true }).click();
  await expect(page.getByLabel(/Парола/)).toHaveAttribute('type', 'password');
  await page.locator('form').locator('button[type="submit"]').click();
}
test('@auth-lifecycle register, verify, login, reset and logout use real database and local email', async ({
  page,
  request,
}, testInfo) => {
  const email = `customer-${testInfo.project.name}-${scenarioId()}@example.test`;
  const password = 'initial password 123';
  const replacement = 'replacement password 456';
  await page.goto('/account');
  await page
    .getByRole('navigation', { name: 'Действия за профила' })
    .getByRole('button', { name: 'Регистрация' })
    .click();
  await fill(page, email, password);
  await expect(page.getByRole('status')).toContainText('Ако профилът');
  await page
    .getByRole('navigation', { name: 'Действия за профила' })
    .getByRole('button', { name: 'Вход' })
    .click();
  await fill(page, email, password);
  await expect(page.locator('#notifications').getByRole('alert')).toContainText(
    'Действието не бе успешно',
  );
  await page.goto(await mailLink(request, email, 'verify'));
  await page.getByRole('button', { name: 'Потвърди', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Готово. Вече можеш да влезеш.');
  await page.getByRole('main').getByRole('link', { name: 'Вход' }).click();
  await fill(page, email, password);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await expect(page.getByText('Клиент', { exact: true })).toBeVisible();
  const session = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'magic_session',
  );
  expect(session?.httpOnly).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain('magic_session');
  const profile = (await (await page.request.get('http://localhost:4100/identity/me')).json()) as {
    id: string;
  };
  const headers = { Origin: 'http://localhost:3100' };
  expect(
    (
      await page.request.patch('http://localhost:4100/identity/me', {
        headers,
        data: { role: 'superadmin' },
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await page.request.patch(`http://localhost:4100/identity/roles/${profile.id}`, {
        headers,
        data: { role: 'admin' },
      })
    ).status(),
  ).toBe(403);
  await page.reload();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Изход', exact: true }).click();
  await expect(page.getByLabel('Имейл', { exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Действия за профила' })
    .getByRole('button', { name: 'Забравена парола' })
    .click();
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.locator('form').locator('button[type="submit"]').click();
  await expect(page.getByRole('status')).toContainText('Ако има профил');
  // Log in again before resetting to prove reset revokes an active session.
  await page
    .getByRole('navigation', { name: 'Действия за профила' })
    .getByRole('button', { name: 'Вход' })
    .click();
  await fill(page, email, password);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  const reset = await mailLink(request, email, 'reset');
  await page.goto(reset);
  await page.getByLabel(/Парола/).fill(replacement);
  await page.getByRole('button', { name: 'Потвърди', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Готово. Вече можеш да влезеш.');
  expect((await page.request.get('http://localhost:4100/identity/me')).status()).toBe(401);
  await page.goto(reset);
  await page.getByLabel(/Парола/).fill(replacement);
  await page.getByRole('button', { name: 'Потвърди', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('невалидна или изтекла');
  await page.goto('/account');
  await fill(page, email, password);
  await expect(page.locator('#notifications').getByRole('alert')).toBeVisible();
  await fill(page, email, replacement);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Изход', exact: true }).click();
  await expect(page.getByLabel('Имейл', { exact: true })).toBeVisible();
});
test('@auth-language-recovery language preserves form state; network and invalid links fail safely', async ({
  page,
}) => {
  await page.goto('/account');
  await page.getByLabel('Имейл', { exact: true }).fill('retained@example.test');
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('retained@example.test');
  await page.route('**/auth/login', (route) => route.abort(), { times: 1 });
  await page.getByLabel(/Password/).fill('long password 123');
  await page.locator('form').locator('button[type="submit"]').click();
  await expect(page.locator('#notifications').getByRole('alert')).toContainText(
    'The action failed',
  );
  await page.goto(`/account?mode=verify&token=${'a'.repeat(64)}`);
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('invalid or expired');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
