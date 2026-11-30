import { scenarioId as randomUUID } from './fixtures/test';
import { test, expect } from './fixtures/test';
import type { Page } from '@playwright/test';
import type { ManagedProduct } from '../packages/contracts/src';
import { productInput } from '../test/fixtures/product';
const headers = { Origin: 'http://localhost:3100' };
async function setup(page: Page, project: string, custom = false) {
  await page.goto('/account');
  await page.getByLabel('Имейл', { exact: true }).fill('admin-' + project + '@example.test');
  await page.getByLabel(/Парола/).fill('Admin fixture password 123');
  await page.locator('form').locator('button[type="submit"]').click();
  await expect(page.getByRole('link', { name: 'Администрация', exact: true })).toBeVisible();
  const response = await page.request.post('http://localhost:4100/admin/products', {
    headers,
    data: {
      ...productInput,
      customizable: custom,
      names: { bg: 'Поръчка ' + project, en: 'Checkout ' + project },
      variants: productInput.variants.map((v) => ({
        ...v,
        sku: ('E2E-CHECKOUT-' + project + '-' + randomUUID().slice(0, 8)).toUpperCase(),
        stock: custom ? null : 1,
        fulfillment: custom ? 'made_to_order' : 'stock',
      })),
    },
  });
  expect(response.ok()).toBe(true);
  const product = (await response.json()) as ManagedProduct;
  await page.request.post('http://localhost:4100/auth/logout', { headers });
  if (custom) {
    const login = await page.request.post('http://localhost:4100/auth/login', {
      headers,
      data: {
        email: 'customer-' + project + '@example.test',
        password: 'Admin fixture password 123',
      },
    });
    expect(login.ok()).toBe(true);
  }
  await page.goto('/products/' + product.id);
  if (custom) {
    await page.getByRole('button', { name: '40 ластика' }).click();
    await page.getByRole('button', { name: 'Червено', exact: true }).click();
  }
  await page.getByRole('button', { name: 'Добави в количката', exact: true }).click();
  await expect(page.getByText('Добавено в количката.')).toBeVisible();
  await page.goto('/cart');
  await page.getByRole('link', { name: 'Към поръчка' }).click();
  await expect(
    page.getByRole('combobox', { name: 'Начин на доставка', exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole('combobox', { name: 'Офис на Еконт', exact: true })).toBeDisabled();
  if (custom)
    await expect(page.getByLabel('Имейл', { exact: true })).toHaveValue(
      'customer-' + project + '@example.test',
    );
  await page.getByLabel('Име и фамилия').fill('Checkout Test');
  await page.getByLabel('Имейл', { exact: true }).fill('checkout-' + project + '@example.test');
  await page.getByLabel('Телефон').fill('0888123456');
  await page.getByRole('combobox', { name: 'Населено място', exact: true }).click();
  await page.getByRole('combobox', { name: 'Търси: Населено място', exact: true }).fill('София');
  await page.getByRole('option', { name: 'София (1000)', exact: true }).click();
  await page.getByRole('combobox', { name: 'Офис на Еконт', exact: true }).click();
  await page.getByRole('combobox', { name: 'Търси: Офис на Еконт', exact: true }).fill('Стрелбище');
  await page.getByRole('option', { name: /Стрелбище/ }).click();
  return product;
}
test('@checkout-session revoked session blocks review; signing in restores checkout without losing the cart', async ({
  page,
}, info) => {
  await setup(page, info.project.name, true);
  await page.getByRole('link', { name: 'Обратно към количката' }).click();
  await page.goBack();
  await expect(page.getByLabel('Име и фамилия')).toHaveValue('Checkout Test');
  await page.reload();
  await expect(page.getByLabel('Телефон')).toHaveValue('0888123456');
  expect(
    (
      await page.request.post('http://localhost:4100/__test/expire-session', {
        headers: { 'X-Magic-Test': 'isolated-local-e2e' },
      })
    ).ok(),
  ).toBe(true);
  const rejected = page.waitForResponse((response) => response.url().endsWith('/checkout/quote'));
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  expect((await rejected).status()).toBe(401);
  await expect(page.getByText(/Действието не завърши/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Поръчай със задължение за плащане' })).toHaveCount(
    0,
  );
  const signIn = page.getByRole('region', { name: 'Влез отново' });
  await signIn
    .getByLabel('Имейл', { exact: true })
    .fill('customer-' + info.project.name + '@example.test');
  await signIn.getByLabel(/Парола/).fill('Admin fixture password 123');
  await signIn.getByRole('button', { name: 'Влез отново' }).click();
  await expect(signIn.getByRole('status')).toContainText('Входът е успешен');
  await expect(page.getByLabel('Име и фамилия')).toHaveValue('Checkout Test');
  await expect(page.getByLabel('Телефон')).toHaveValue('0888123456');
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  await expect(
    page.getByRole('button', { name: 'Поръчай със задължение за плащане' }),
  ).toBeVisible();
  await page.goto('/cart');
  await expect(page.getByText('40 ластика · Червено', { exact: true })).toBeVisible();
});
test('@checkout-validation API rejects invalid contact, delivery, quantity and client prices', async ({
  page,
}, info) => {
  const product = await setup(page, info.project.name);
  const input = {
    cart: { items: [{ productId: product.id, sku: product.variants[0]?.sku, quantity: 1 }] },
    contact: { name: 'Validation Buyer', email: 'validation@example.test', phone: '0888123456' },
    delivery: { kind: 'office', cityId: 41, officeCode: '1171' },
    locale: 'bg',
  };
  const invalid = [
    { ...input, contact: { ...input.contact, phone: 'invalid' } },
    { ...input, contact: { ...input.contact, name: '' } },
    { ...input, delivery: { kind: 'address', cityId: 41, street: '', number: '' } },
    { ...input, delivery: { ...input.delivery, cityId: 999999 } },
    { ...input, delivery: { ...input.delivery, officeCode: 'invalid' } },
    { ...input, cart: { items: input.cart.items.map((item) => ({ ...item, quantity: 0 })) } },
    { ...input, cart: { items: input.cart.items.map((item) => ({ ...item, priceCents: 1 })) } },
    { ...input, totalCents: 1 },
  ];
  for (const data of invalid) {
    expect(
      (await page.request.post('http://localhost:4100/checkout/quote', { headers, data })).status(),
    ).toBe(400);
  }
  const valid = await page.request.post('http://localhost:4100/checkout/quote', {
    headers,
    data: input,
  });
  expect(valid.status()).toBe(201);
  expect((await valid.json()).totalCents).toBe(450);
});
test('@checkout-cod guest reviews Econt COD totals, switches language, submits, reloads receipt and cancels', async ({
  page,
}, info) => {
  await setup(page, info.project.name);
  await page.getByLabel('Телефон').fill('invalid');
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  await expect(page.getByText('Въведи телефон като 0876231039 или +359876231039.')).toBeVisible();
  await page.getByLabel('Телефон').fill('0888123456');
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  await expect(page.getByText(/ТЕСТОВ РЕЖИМ/)).toBeVisible();
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByLabel('Full name')).toHaveValue('Checkout Test');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath('checkout-review.png'), fullPage: true });
  const response = page.waitForResponse((r) => r.url().endsWith('/checkout/orders'));
  await page.getByRole('button', { name: 'Place order with obligation to pay' }).click();
  const receipt = await (await response).json();
  await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
  expect(receipt.totalCents).toBe(450);
  expect(receipt.paymentStatus).toBe('unpaid');
  await page.reload();
  await expect(page.getByText(receipt.publicNumber)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('order-receipt.png'), fullPage: true });
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Continue shopping', exact: true }).click();
  await expect(page).toHaveURL(/\/#catalog$/);
  await page.goto('/cart');
  await expect(page.getByText('Your cart is empty.')).toBeVisible();
});
test('@checkout-recovery lost order response retries same request, shipping errors recover and address selection survives language switch', async ({
  page,
}, info) => {
  await setup(page, info.project.name);
  await page
    .getByRole('combobox', { name: 'Начин на доставка', exact: true })
    .selectOption('address');
  await page.getByLabel('Улица / булевард').fill('Кестенова гора');
  await page.getByLabel('Номер', { exact: true }).fill('21');
  await page.route('**/checkout/quote', (route) => route.abort(), { times: 1 });
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  await expect(page.getByText(/Действието не завърши/)).toBeVisible();
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  await expect(
    page.getByRole('button', { name: 'Поръчай със задължение за плащане' }),
  ).toBeVisible();
  let orderId = '';
  await page.route(
    '**/checkout/orders',
    async (route) => {
      const response = await route.fetch();
      orderId = (await response.json()).publicNumber;
      await route.abort();
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Поръчай със задължение за плащане' }).click();
  await expect(page.getByText(/Действието не завърши/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(orderId, { exact: true })).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Откажи поръчката', exact: true }).click();
  await expect(page.getByText('Отказана', { exact: true })).toBeVisible();
});

test('@checkout-account authenticated custom order preserves its configuration and sends an outbox email', async ({
  page,
  request,
}, info) => {
  await setup(page, info.project.name, true);
  const email = 'custom-' + randomUUID() + '@example.test';
  await page.getByLabel('Имейл', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  await expect(
    page.getByRole('button', { name: 'Поръчай със задължение за плащане' }),
  ).toBeVisible();
  const response = page.waitForResponse((r) => r.url().endsWith('/checkout/orders'));
  await page.getByRole('button', { name: 'Поръчай със задължение за плащане' }).click();
  const receipt = await (await response).json();
  expect(receipt.totalCents).toBe(490);
  expect(receipt.lines[0].item.customization).toEqual({ loops: 40, colors: ['red'] });
  expect(
    (
      await request.post('http://localhost:4100/__test/worker', {
        headers: { 'X-Magic-Test': 'isolated-local-e2e' },
      })
    ).ok(),
  ).toBe(true);
  await expect
    .poll(
      async () => {
        const messages = await (
          await request.get(
            'http://localhost:8025/api/v1/search?query=' + encodeURIComponent('to:' + email),
          )
        ).json();
        for (const message of messages.messages) {
          const detail = await (
            await request.get('http://localhost:8025/api/v1/message/' + message.ID)
          ).json();
          if (detail.Text.includes(receipt.publicNumber) && detail.Text.includes('4,90'))
            return true;
        }
        return false;
      },
      { timeout: 20000 },
    )
    .toBe(true);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Откажи поръчката', exact: true }).click();
  await expect(page.getByText('Отказана', { exact: true })).toBeVisible();
  await page.goto('/account/orders');
  await page.getByLabel('Номер, име или имейл').fill(receipt.id);
  await expect(page.getByText('Общо: 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: receipt.publicNumber, exact: true }).click();
  await expect(
    page.getByRole('heading', { name: `Детайли за поръчка ${receipt.publicNumber}` }),
  ).toBeVisible();
});

test('@checkout-race independent guests compete for the last unit and replay the winning request safely', async ({
  page,
  request,
}, info) => {
  const product = await setup(page, info.project.name);
  const quoteResponse = page.waitForResponse((r) => r.url().endsWith('/checkout/quote'));
  await page.getByRole('button', { name: 'Провери цена и доставка' }).click();
  const first = await (await quoteResponse).json();
  const item = { productId: product.id, sku: product.variants[0]?.sku, quantity: 1 };
  const secondResponse = await request.post('http://localhost:4100/checkout/quote', {
    headers,
    data: {
      cart: { items: [item] },
      delivery: { kind: 'office', cityId: 41, officeCode: '1171' },
      contact: {
        name: 'Second Buyer',
        email: 'second-' + randomUUID() + '@example.test',
        phone: '0888123456',
      },
      locale: 'bg',
    },
  });
  expect(secondResponse.status()).toBe(201);
  const second = await secondResponse.json();
  const attempts = [
    { quoteId: first.id, key: randomUUID() },
    { quoteId: second.id, key: randomUUID() },
  ];
  const results = await Promise.all([
    page.request.post('http://localhost:4100/checkout/orders', { headers, data: attempts[0] }),
    request.post('http://localhost:4100/checkout/orders', { headers, data: attempts[1] }),
  ]);
  expect(results.map((r) => r.status()).sort()).toEqual([201, 409]);
  const winner = results.findIndex((r) => r.status() === 201);
  const attempt = attempts[winner];
  const result = results[winner];
  if (!attempt || !result) throw new Error('winning request missing');
  const receipt = await result.json();
  const replay = await request.post('http://localhost:4100/checkout/orders', {
    headers,
    data: attempt,
  });
  expect((await replay.json()).id).toBe(receipt.id);
  const cart = await request.post('http://localhost:4100/cart/quote', { data: { items: [item] } });
  expect((await cart.json()).valid).toBe(false);
  const denied = await request.post('http://localhost:4100/checkout/receipt', {
    headers,
    data: { key: randomUUID() },
  });
  expect(denied.status()).toBe(404);
  const cancelled = await request.post('http://localhost:4100/checkout/cancel', {
    headers,
    data: { key: attempt.key },
  });
  expect((await cancelled.json()).status).toBe('cancelled');
});
