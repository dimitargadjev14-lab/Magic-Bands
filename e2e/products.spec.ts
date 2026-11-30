import { scenarioId } from './fixtures/test';
import { expect, test } from './fixtures/test';
import type { Page } from '@playwright/test';
async function save(page: Page, method: 'POST' | 'PATCH') {
  const response = page.waitForResponse(
    (r) => r.url().includes('/admin/products') && r.request().method() === method,
  );
  await page.getByRole('button', { name: 'Запази продукт', exact: true }).click();
  const result = await response;
  expect(result.ok()).toBe(true);
  await expect(page.getByText('Промяната е запазена.')).toBeVisible();
  return result.json() as Promise<{ id: string }>;
}
test('@product-management admin creates bilingual variants and photos, publishes, edits and archives a real product', async ({
  page,
}, info) => {
  const runId = scenarioId();
  const name = 'Тестов модел ' + info.project.name + '-' + runId;
  const english = 'Test model ' + info.project.name + '-' + runId;
  const sku = 'E2E-' + info.project.name + '-' + scenarioId();
  await page.goto('/account');
  await page
    .getByLabel('Имейл', { exact: true })
    .fill('admin-' + info.project.name + '@example.test');
  await page.getByLabel(/Парола/).fill('Admin fixture password 123');
  await page.locator('form').locator('button[type="submit"]').click();
  await page.getByRole('link', { name: 'Администрация', exact: true }).click();
  await page.getByRole('link', { name: 'Продукти', exact: true }).click();
  await page.getByRole('button', { name: 'Нов продукт', exact: true }).click();
  await page.getByLabel('Име (BG)', { exact: true }).fill(name);
  await page.getByLabel('Име (EN)', { exact: true }).fill(english);
  await page.getByLabel('Описание (BG)').fill('Гривна за интеграционна проверка.');
  await page.getByLabel('Описание (EN)').fill('Bracelet for integration verification.');
  await page.getByLabel('Категория (BG)').fill('Тестова колекция');
  await page.getByLabel('Категория (EN)').fill('Test collection');
  const first = page.getByRole('group', { name: 'Вариант 1', exact: true });
  await expect(first.getByLabel('SKU', { exact: true })).toHaveValue(/^MB-[A-F0-9]{16}$/);
  await first.getByLabel('SKU', { exact: true }).fill(sku);
  await first.getByLabel('Цена (EUR)').fill('15,99');
  await first.getByLabel('Наличност', { exact: true }).fill('2');
  await page.getByLabel(/Качи снимка/).setInputFiles('e2e/fixtures/product.png');
  await expect(page.getByRole('img', { name: 'Снимка 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Добави вариант' }).click();
  const second = page.getByRole('group', { name: 'Вариант 2', exact: true });
  await second.getByLabel('SKU', { exact: true }).fill(sku + '-CUSTOM');
  await second.getByLabel('Име на вариант (BG)').fill('По поръчка');
  await second.getByLabel('Име на вариант (EN)').fill('Custom');
  await second.getByLabel('Цена (EUR)').fill('18.50');
  await second.getByLabel('Начин на изпълнение').selectOption('made_to_order');
  const product = await save(page, 'POST');
  expect((await page.request.get('http://localhost:4100/products/' + product.id)).status()).toBe(
    404,
  );
  await page.getByLabel('Търси по име или SKU').fill(name);
  await page.getByRole('button', { name: 'Редактирай', exact: true }).click();
  await page.getByLabel('Публикуван', { exact: true }).check();
  await save(page, 'PATCH');
  await page.goto('/');
  await page
    .getByRole('combobox', { name: 'Категория', exact: true })
    .selectOption('Тестова колекция');
  await page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name, exact: true })).toBeVisible();
  await expect(page.getByText('Наличност: 2', { exact: true })).toBeVisible();
  await page.getByLabel('Избери вариант').selectOption(sku.toUpperCase() + '-CUSTOM');
  await expect(page.getByText('Изработка по поръчка', { exact: true })).toBeVisible();
  const url = page.url();
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  expect(page.url()).toBe(url);
  await expect(page.getByRole('heading', { name: english, exact: true })).toBeVisible();
  await expect(page).toHaveTitle(english + ' — Magic Bands');
  await expect(page.getByLabel('Choose a variant')).toHaveValue(sku.toUpperCase() + '-CUSTOM');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: info.outputPath('product-detail.png'), fullPage: true });
  await page.getByRole('button', { name: 'Switch to Български' }).click();
  await page.goto('/admin/products');
  await page.getByLabel('Търси по име или SKU').fill(name);
  await page.getByRole('button', { name: 'Редактирай', exact: true }).click();
  await page.getByLabel('Име (BG)', { exact: true }).fill(name + ' редакция');
  await save(page, 'PATCH');
  await page.getByRole('button', { name: 'Архивирай', exact: true }).click();
  const archived = page.waitForResponse(
    (r) => r.url().endsWith('/archive') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Потвърди архивирането' }).click();
  expect((await archived).ok()).toBe(true);
  expect((await page.request.get('http://localhost:4100/products/' + product.id)).status()).toBe(
    404,
  );
  await page.goto('/products/' + product.id);
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
});
test('@product-permissions customer cannot create products, upload media or access unpublished details', async ({
  page,
}, info) => {
  await page.goto('/account');
  await page
    .getByLabel('Имейл', { exact: true })
    .fill('customer-' + info.project.name + '@example.test');
  await page.getByLabel(/Парола/).fill('Admin fixture password 123');
  await page.locator('form').locator('button[type="submit"]').click();
  await expect(page.getByText('Клиент', { exact: true })).toBeVisible();
  await page.goto('/admin/products');
  await expect(page.getByRole('heading', { name: 'Нямаш достъп до тази страница' })).toBeVisible();
  const headers = { Origin: 'http://localhost:3100' };
  expect(
    (
      await page.request.post('http://localhost:4100/admin/products', { headers, data: {} })
    ).status(),
  ).toBe(403);
  expect(
    (
      await page.request.post('http://localhost:4100/admin/media', {
        headers,
        multipart: { file: { name: 'p.png', mimeType: 'image/png', buffer: Buffer.from('bad') } },
      })
    ).status(),
  ).toBe(403);
  await page.goto('/products/not-a-valid-id');
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
});
