import { test, expect, scenarioId } from './fixtures/test';
import { mailLink } from './fixtures/mail';
import type { APIRequestContext, Page } from '@playwright/test';
const headers = { Origin: 'http://localhost:3100' };
const controls = { 'X-Magic-Test': 'isolated-local-e2e' };
async function control(request: APIRequestContext, action: string) {
  expect(
    (await request.post('http://localhost:4100/__test/' + action, { headers: controls })).status(),
  ).toBe(200);
}
async function register(page: Page, request: APIRequestContext, email: string) {
  await page.goto('/account');
  await page
    .getByRole('navigation', { name: 'Действия за профила' })
    .getByRole('button', { name: 'Регистрация' })
    .click();
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.getByLabel(/Парола/).fill('Workflow password 123');
  await page.locator('form').locator('button[type="submit"]').click();
  await expect(page.getByRole('status')).toContainText('Ако профилът');
  await page.goto(await mailLink(request, email, 'verify'));
  await page.getByRole('button', { name: 'Потвърди', exact: true }).click();
  await page.getByRole('main').getByRole('link', { name: 'Вход' }).click();
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.getByLabel(/Парола/).fill('Workflow password 123');
  await page.locator('form').locator('button[type="submit"]').click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
}
async function purchase(page: Page, email: string) {
  await page.goto('/products/00000000-0000-4000-8000-000000000001');
  await page.getByRole('button', { name: 'Добави в количката', exact: true }).click();
  await page.goto('/cart');
  await page.getByRole('link', { name: 'Към поръчка' }).click();
  await page.getByLabel('Име и фамилия').fill('Lifecycle Buyer');
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.getByLabel('Телефон').fill('0888123456');
  await page.getByRole('combobox', { name: 'Населено място', exact: true }).click();
  await page.getByRole('combobox', { name: 'Търси: Населено място', exact: true }).fill('София');
  await page.getByRole('option', { name: 'София (1000)', exact: true }).click();
  await page.getByRole('combobox', { name: 'Офис на Еконт', exact: true }).click();
  await page.getByRole('combobox', { name: 'Търси: Офис на Еконт', exact: true }).fill('Стрелбище');
  await page.getByRole('option', { name: /Стрелбище/ }).click();
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  const response = page.waitForResponse((r) => r.url().endsWith('/checkout/orders'));
  await page.getByRole('button', { name: 'Поръчай със задължение за плащане' }).click();
  const receipt = await (await response).json();
  await expect(page.getByText(receipt.publicNumber, { exact: true })).toBeVisible();
  expect(receipt.publicNumber).toMatch(/^MB-[0-9]{6,10}$/);
  return receipt as { id: string; publicNumber: string };
}
async function orderMessages(request: APIRequestContext, email: string, number: string) {
  const result = await (
    await request.get(
      'http://localhost:8025/api/v1/search?query=' + encodeURIComponent('to:' + email),
    )
  ).json();
  const matches = [];
  for (const message of result.messages) {
    const detail = await (
      await request.get('http://localhost:8025/api/v1/message/' + message.ID)
    ).json();
    if (detail.Text.includes(number)) matches.push(message.ID);
  }
  return matches;
}
test('@purchase-lifecycle registration, verified login, purchase, durable mail retry, own history and logout', async ({
  page,
  request,
}) => {
  const email = 'lifecycle-' + scenarioId() + '@example.test';
  await register(page, request, email);
  // Ignore pre-existing sink messages from earlier runs with the same deterministic fixture ID.
  const previous = await orderMessages(request, email, 'MB-');
  await control(request, 'mail-fail');
  const receipt = await purchase(page, email);
  await control(request, 'worker');
  expect(
    (await orderMessages(request, email, receipt.publicNumber)).filter(
      (id) => !previous.includes(id),
    ),
  ).toHaveLength(0);
  await control(request, 'mail-restore');
  await control(request, 'retry-mail');
  await expect
    .poll(
      async () =>
        (await orderMessages(request, email, receipt.publicNumber)).filter(
          (id) => !previous.includes(id),
        ).length,
    )
    .toBe(1);
  await control(request, 'worker');
  expect(
    (await orderMessages(request, email, receipt.publicNumber)).filter(
      (id) => !previous.includes(id),
    ),
  ).toHaveLength(1);
  await page.goto('/account');
  await page.getByRole('link', { name: 'Поръчки', exact: true }).click();
  await page.getByLabel('Номер, име или имейл').fill(receipt.publicNumber);
  await page.getByRole('button', { name: receipt.publicNumber, exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Детайли за поръчка ' + receipt.publicNumber }),
  ).toBeVisible();
  await page.goto('/account');
  await page.getByRole('button', { name: 'Изход', exact: true }).click();
  await expect(page.getByLabel('Имейл', { exact: true })).toBeVisible();
  expect((await page.request.get('http://localhost:4100/orders/' + receipt.id)).status()).toBe(401);
});
test('@guest-claim guest capability and matching verified email link a purchase once', async ({
  page,
  request,
}) => {
  const email = 'guest-' + scenarioId() + '@example.test';
  const receipt = await purchase(page, email);
  await register(page, request, email);
  const claimResponse = page.waitForResponse((r) => r.url().endsWith('/checkout/claim'));
  await page.getByRole('button', { name: 'Добави гост-поръчката към профила' }).click();
  expect((await claimResponse).status()).toBe(201);
  await expect(page.getByText('Поръчката е добавена към профила.')).toBeVisible();
  const attempt = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('magic-checkout-guest') ?? '{}'),
  );
  expect(
    (
      await page.request.post('http://localhost:4100/checkout/claim', {
        headers,
        data: { key: attempt.key },
      })
    ).status(),
  ).toBe(201);
  await page.getByRole('link', { name: 'Поръчки', exact: true }).click();
  await page.getByLabel('Номер, име или имейл').fill(receipt.publicNumber);
  await expect(page.getByText('Общо: 1', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: receipt.publicNumber, exact: true })).toBeVisible();
  expect(
    (
      await page.request.post('http://localhost:4100/checkout/claim', {
        headers,
        data: { key: scenarioId() },
      })
    ).status(),
  ).toBe(404);
});
