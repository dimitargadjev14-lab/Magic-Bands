import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures/test';
import type { Page, TestInfo } from '@playwright/test';
import { scenarioId as randomUUID } from './fixtures/test';
import { productInput } from '../test/fixtures/product';
import type { ManagedProduct } from '../packages/contracts/src';

async function accessible(page: Page, info: TestInfo, step: string) {
  // Full axe rule set in Chromium; Firefox's scanner reproducibly SIGSEGVs
  // (also on Linux CI). Every engine still runs the interaction/reflow assertions.
  if (info.project.name.includes('chromium')) {
    const scan = await new AxeBuilder({ page }).analyze();
    expect(scan.violations, step).toEqual([]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), step).toBe(
    true,
  );
  expect(
    await page
      .locator('input:not([type="checkbox"]), select, textarea')
      .evaluateAll((elements) =>
        elements.every((element) => parseFloat(getComputedStyle(element).fontSize) >= 16),
      ),
    step + ' readable controls',
  ).toBe(true);
  await page.screenshot({ path: info.outputPath(step + '.png'), fullPage: true });
}
async function login(page: Page, project: string) {
  const response = await page.request.post('http://localhost:4100/auth/login', {
    headers: { Origin: 'http://localhost:3100' },
    data: { email: `superadmin-${project}@example.test`, password: 'Admin fixture password 123' },
  });
  expect(response.ok()).toBe(true);
}

let fixtureProduct: ManagedProduct | undefined;
test.afterEach(async ({ page }, info) => {
  if (!fixtureProduct) return;
  await login(page, info.project.name);
  const archived = await page.request.post(
    'http://localhost:4100/admin/products/' + fixtureProduct.id + '/archive',
    {
      headers: { Origin: 'http://localhost:3100' },
      data: { revision: fixtureProduct.revision },
    },
  );
  fixtureProduct = undefined;
  expect(archived.ok()).toBe(true);
});

test('@accessibility public screens, keyboard navigation and mobile form readability', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  await expect(page.locator('.product-card').first()).toBeVisible();
  await accessible(page, info, '01-catalog');
  if (await page.getByRole('button', { name: /Основна навигация|Main navigation/ }).isVisible())
    await page.getByRole('button', { name: /Основна навигация|Main navigation/ }).click();
  await page
    .getByRole('navigation')
    .filter({ visible: true })
    .getByRole('link', { name: 'Колекцията' })
    .click();
  await expect(page.getByRole('searchbox')).toBeInViewport();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe(
    'auto',
  );
  await page.goto('/account');
  await expect(page.getByLabel('Имейл', { exact: true })).toBeEnabled();
  await accessible(page, info, '02-account');
  expect(
    await page
      .getByLabel('Имейл', { exact: true })
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  await page.getByRole('link', { name: 'Към съдържанието' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await accessible(page, info, '03-account-en');
  await info.attach('local-navigation.json', {
    contentType: 'application/json',
    body: JSON.stringify(
      await page.evaluate(() => ({
        navigation: performance.getEntriesByType('navigation').map((entry) => entry.toJSON()),
        paint: performance.getEntriesByType('paint').map((entry) => entry.toJSON()),
        elements: document.querySelectorAll('*').length,
      })),
    ),
  });
});

test('@accessibility-commerce bounded city search, product, cart, checkout and administrative grid', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await login(page, info.project.name);
  const created = await page.request.post('http://localhost:4100/admin/products', {
    headers: { Origin: 'http://localhost:3100' },
    data: {
      ...productInput,
      names: { bg: 'Ярка достъпна гривна', en: 'Zebra accessible bracelet' },
      customizable: false,
      variants: productInput.variants.map((v) => ({ ...v, sku: 'A11Y-' + randomUUID(), stock: 2 })),
    },
  });
  expect(created.ok()).toBe(true);
  const product = (await created.json()) as ManagedProduct;
  fixtureProduct = product;
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/admin/accounts');
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('table').scrollIntoViewIfNeeded();
  await accessible(page, info, '04-admin-grid');
  await page.getByRole('region', { name: 'Таблица: Профили и роли', exact: true }).last().focus();
  await page.keyboard.press('ArrowRight');
  await page.request.post('http://localhost:4100/auth/logout', {
    headers: { Origin: 'http://localhost:3100' },
  });
  await page.goto('/products/' + product.id);
  await expect(page.getByRole('button', { name: 'Добави в количката', exact: true })).toBeEnabled();
  await accessible(page, info, '05-product');
  await page.getByRole('button', { name: 'Добави в количката', exact: true }).click();
  await expect(page.getByText('Добавено в количката.')).toBeVisible();
  await page.goto('/cart');
  await expect(page.getByRole('link', { name: 'Към поръчка' })).toBeVisible();
  await accessible(page, info, '06-cart');
  const cities = Array.from({ length: 5500 }, (_, index) => ({
    id: index + 100,
    name: `Място ${index}`,
    nameEn: `City ${index}`,
    postCode: String(index),
  }));
  cities.push({ id: 41, name: 'София', nameEn: 'Sofia', postCode: '1000' });
  await page.route('**/shipping/cities', (route) => route.fulfill({ json: cities }));
  await page.getByRole('link', { name: 'Към поръчка' }).click();
  const city = page.getByRole('combobox', { name: 'Населено място', exact: true });
  await city.click();
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(50);
  await city.click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await city.click();
  await page.getByRole('combobox', { name: 'Търси: Населено място', exact: true }).fill('Sofia');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
  await page.getByRole('option', { name: 'София (1000)' }).click();
  await page.getByRole('combobox', { name: 'Офис на Еконт', exact: true }).click();
  await page.getByRole('option', { name: /Стрелбище/ }).click();
  await city.click();
  await page
    .getByRole('combobox', { name: 'Търси: Населено място', exact: true })
    .fill('no matches');
  await expect(city).toContainText('София');
  await expect(page.getByRole('status')).toContainText('Няма резултати');
  await page.getByRole('combobox', { name: 'Търси: Населено място', exact: true }).press('Escape');
  await accessible(page, info, '07-checkout');
  expect(
    await page
      .locator('.checkout-fields input, .checkout-fields select')
      .evaluateAll((els) => els.every((el) => parseFloat(getComputedStyle(el).fontSize) >= 16)),
  ).toBe(true);
  expect(await page.evaluate(() => document.querySelectorAll('*').length)).toBeLessThan(500);
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByRole('combobox', { name: 'City / village', exact: true })).toContainText(
    'Sofia',
  );
  await expect(page.getByRole('combobox', { name: 'Econt office', exact: true })).toContainText(
    'Strelbishte',
  );
  await accessible(page, info, '08-checkout-en');
  await page.getByRole('combobox', { name: 'City / village', exact: true }).click();
  await page.getByRole('combobox', { name: 'Search: City / village', exact: true }).fill('City 0');
  await page.getByRole('option', { name: 'City 0 (0)', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Econt office', exact: true })).not.toContainText(
    'Strelbishte',
  );
});
