import { scenarioId } from './fixtures/test';
import { expect, test } from './fixtures/test';
import type { Page } from '@playwright/test';
import { productInput } from '../test/fixtures/product';
import type { ManagedProduct, ProductInput, ProductVariant } from '../packages/contracts/src';
const headers = { Origin: 'http://localhost:3100' };
async function create(page: Page, project: string, customizable = false) {
  await page.goto('/account');
  await page.getByLabel('Имейл', { exact: true }).fill('admin-' + project + '@example.test');
  await page.getByLabel(/Парола/).fill('Admin fixture password 123');
  await page.locator('form').locator('button[type="submit"]').click();
  await expect(page.getByRole('link', { name: 'Администрация', exact: true })).toBeVisible();
  const input: ProductInput = {
    ...productInput,
    customizable,
    names: { bg: 'Количка ' + project, en: 'Cart bracelet ' + project },
    variants: [
      {
        ...(productInput.variants[0] as ProductVariant),
        sku: (
          'E2E-CART-' +
          project +
          '-' +
          Number(customizable) +
          '-' +
          scenarioId()
        ).toUpperCase(),
        fulfillment: customizable ? 'made_to_order' : 'stock',
        stock: customizable ? null : 2,
      },
    ],
  };
  const response = await page.request.post('http://localhost:4100/admin/products', {
    headers,
    data: input,
  });
  expect(response.ok()).toBe(true);
  return { product: (await response.json()) as ManagedProduct, input };
}
async function archive(page: Page, product: ManagedProduct) {
  const response = await page.request.post(
    'http://localhost:4100/admin/products/' + product.id + '/archive',
    { headers, data: { revision: product.revision } },
  );
  expect(response.ok()).toBe(true);
}
test('@cart-recovery cart persists, checks changed prices/stock, retries offline failures and removes archived items', async ({
  page,
}, info) => {
  const { product, input } = await create(page, info.project.name);
  await page.goto('/products/' + product.id);
  await page.getByRole('button', { name: 'Добави в количката', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Добавено в количката.');
  await page.goto('/cart');
  await expect(page.getByRole('heading', { name: product.names.bg })).toBeVisible();
  await page.getByRole('button', { name: 'Увеличи количеството' }).click();
  await expect(page.getByLabel('Количество', { exact: true })).toHaveText('2');
  await page.reload();
  await expect(page.getByLabel('Количество', { exact: true })).toHaveText('2');
  const updated = await page.request.patch('http://localhost:4100/admin/products/' + product.id, {
    headers,
    data: {
      revision: product.revision,
      product: {
        ...input,
        variants: input.variants.map((v) => ({ ...v, priceCents: 200, stock: 1 })),
      },
    },
  });
  expect(updated.ok()).toBe(true);
  const current = (await updated.json()) as ManagedProduct;
  await page.getByRole('button', { name: 'Провери отново' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('надвишава наличността');
  await page.getByRole('button', { name: 'Намали количеството' }).click();
  await expect(page.getByText('Цената е променена. Показана е актуалната цена.')).toBeVisible();
  await page.route('**/cart/quote', (route) => route.abort());
  await page.getByRole('button', { name: 'Провери отново' }).click();
  await expect(page.getByText('Не успяхме да проверим количката. Опитай отново.')).toBeVisible();
  await page.unroute('**/cart/quote');
  await archive(page, current);
  await page.getByRole('button', { name: 'Провери отново' }).click();
  await expect(
    page.getByText('Този продукт или вариант вече не е достъпен. Премахни го от количката.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Премахни', exact: true }).click();
  await expect(page.getByText('Количката е празна.')).toBeVisible();
});
test('@customizer-cart custom colours and sizes survive same-URL language switch and cart reload with authoritative prices', async ({
  page,
  browser,
}, info) => {
  const { product } = await create(page, info.project.name, true);
  const guest = await browser.newContext({ viewport: info.project.use.viewport });
  const shop = await guest.newPage();
  try {
    await shop.goto('http://localhost:3100/products/' + product.id);
    await expect(
      shop.getByRole('button', { name: 'Добави в количката', exact: true }),
    ).toBeDisabled();
    await shop.getByRole('button', { name: '40 ластика', exact: true }).click();
    await shop.getByRole('button', { name: 'Червено', exact: true }).click();
    await shop.getByRole('button', { name: 'Синьо', exact: true }).click();
    const url = shop.url();
    await shop.getByRole('button', { name: 'Превключи на English' }).click();
    expect(shop.url()).toBe(url);
    await expect(shop.getByRole('button', { name: '40 bands', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(shop.getByRole('button', { name: 'Red', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(shop.getByText('€2.30', { exact: true })).toBeVisible();
    await shop.getByRole('button', { name: 'Add to cart', exact: true }).click();
    await expect(shop.getByRole('status')).toContainText('Added');
    await shop.getByRole('button', { name: 'Dismiss notification' }).click();
    await expect(shop.getByRole('status')).toHaveCount(0);
    await shop.screenshot({ path: info.outputPath('product.png'), fullPage: true });
    await shop.goto('http://localhost:3100/cart');
    await expect(shop.getByText('40 bands · Red, Blue', { exact: true })).toBeVisible();
    await shop.reload();
    await expect(shop.getByText('40 bands · Red, Blue', { exact: true })).toBeVisible();
    await expect(shop.getByText('Product subtotal: €2.30', { exact: true })).toBeVisible();
    expect(await shop.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await shop.screenshot({ path: info.outputPath('cart.png'), fullPage: true });
    await shop.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(shop.getByText('Your cart is empty.')).toBeVisible();
  } finally {
    await guest.close();
    await archive(page, product);
  }
});
