import { expect, test } from './fixtures/test';
test('@orders admin processes a COD order and customer sees only their orders', async ({
  page,
}, info) => {
  async function login(role: string) {
    await page.goto('/account');
    await page
      .getByLabel('Имейл', { exact: true })
      .fill(`${role}-${info.project.name}@example.test`);
    await page.getByLabel(/Парола/).fill('Admin fixture password 123');
    await page.locator('form').locator('button[type="submit"]').click();
    await expect(page.getByRole('button', { name: 'Изход', exact: true })).toBeVisible();
  }
  await login('admin');
  await page.goto('/admin/orders');
  await page.getByLabel('Номер, име или имейл').fill(`orders-${info.project.name}@example.test`);
  await page.getByRole('combobox', { name: 'Редове', exact: true }).selectOption('10');
  await expect(page.getByText('Общо: 12', { exact: true })).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(11);
  await page.getByRole('button', { name: 'Следваща', exact: true }).click();
  await expect(page.getByRole('row')).toHaveCount(3);
  const button = page.getByRole('row').nth(1).getByRole('button');
  const number = (await button.innerText()).trim();
  const id = await button.getAttribute('data-order-id');
  if (!id) throw new Error('Order ID missing');
  await button.click();
  await expect(page.getByRole('heading', { name: `Детайли за поръчка ${number}` })).toBeVisible();
  async function action(value: string) {
    await page.getByRole('combobox', { name: 'Действие', exact: true }).selectOption(value);
    await page.getByLabel('Бележка / основание').fill('Проверено — документ 123');
    await page.getByRole('button', { name: 'Приложи действието', exact: true }).click();
    await expect(page.locator('#notifications')).toContainText('Действието е записано.');
    await page.getByRole('button', { name: 'Затвори известието' }).click();
  }
  for (const value of ['confirm', 'prepare', 'label', 'ship', 'deliver', 'paid', 'track'])
    await action(value);
  await expect(page.getByText('Доставена · Получен наложен платеж', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByLabel('Number, name or email')).toHaveValue(
    `orders-${info.project.name}@example.test`,
  );
  await expect(page.getByText('Delivered · COD received', { exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('order-admin.png'), fullPage: true });
  await page.getByRole('button', { name: 'Switch to Български' }).click();
  await action('return');
  await action('refund');
  await page.goto('/account');
  await page.getByRole('button', { name: 'Изход', exact: true }).click();
  await expect(page.locator('form')).toBeVisible();
  await login('customer');
  await page.getByRole('link', { name: 'Поръчки', exact: true }).click();
  await page.getByLabel('Номер, име или имейл').fill(id);
  await expect(page.getByText('Общо: 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: number, exact: true }).click();
  await expect(page.getByText('Върната · Сумата е възстановена', { exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Действие', exact: true })).toHaveCount(0);
  await page.goto('/admin/orders');
  await expect(page.getByRole('heading', { name: 'Нямаш достъп до тази страница' })).toBeVisible();
  expect((await page.request.get('http://localhost:4100/admin/orders/' + id)).status()).toBe(403);
  await page.goto('/account');
  await page.getByRole('button', { name: 'Изход', exact: true }).click();
  await expect(page.locator('form')).toBeVisible();
  expect((await page.request.get('http://localhost:4100/orders/' + id)).status()).toBe(401);
  await login('admin');
  // Staff privileges do not turn another customer's purchase into a personal order.
  expect((await page.request.get('http://localhost:4100/orders/' + id)).status()).toBe(404);
  await page.getByRole('link', { name: 'Поръчки', exact: true }).click();
  await page.getByLabel('Номер, име или имейл').fill(id);
  await expect(page.getByText('Общо: 0', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: number, exact: true })).toHaveCount(0);
});
