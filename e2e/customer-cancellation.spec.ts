import { expect, test, scenarioId } from './fixtures/test';
const base = 'http://localhost:4100';
const headers = { Origin: 'http://localhost:3100' };
test('@customer-cancellation customer cancels a prepared carrier label and finds the order by number', async ({
  page,
}, info) => {
  async function login(role: string) {
    expect(
      (
        await page.request.post(base + '/auth/login', {
          headers,
          data: {
            email: `${role}-${info.project.name}@example.test`,
            password: 'Admin fixture password 123',
          },
        })
      ).ok(),
    ).toBe(true);
  }
  await login('admin');
  const list = await (
    await page.request.get(
      base +
        '/admin/orders?size=10&search=' +
        encodeURIComponent(`orders-${info.project.name}@example.test`),
    )
  ).json();
  const order = list.items[0];
  let detail = await (await page.request.get(base + '/admin/orders/' + order.id)).json();
  for (const action of ['confirm', 'prepare', 'label']) {
    const response = await page.request.post(base + '/admin/orders/' + order.id, {
      headers,
      data: {
        key: scenarioId(),
        revision: detail.revision,
        action,
        note: 'Carrier cancellation workflow',
      },
    });
    expect(response.ok()).toBe(true);
    detail = await response.json();
  }
  expect(detail.receipt.shipmentStatus).toBe('ready');
  await page.request.post(base + '/auth/logout', { headers });
  await login('customer');
  await page.goto('/account/orders');
  await page.getByLabel('Номер, име или имейл').fill(order.publicNumber.replace('MB-', ''));
  await expect(page.getByText('Общо: 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: order.publicNumber, exact: true }).click();
  const cancel = page.getByRole('button', { name: 'Откажи поръчката', exact: true });
  page.once('dialog', (dialog) => dialog.dismiss());
  await cancel.click();
  await expect(cancel).toBeEnabled();
  page.once('dialog', (dialog) => dialog.accept());
  await cancel.click();
  await expect(cancel).toHaveCount(0);
  await expect(page.getByText('Отказана · Неплатена', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByLabel('Номер, име или имейл').fill(order.publicNumber);
  await page.getByRole('button', { name: order.publicNumber, exact: true }).click();
  await expect(cancel).toHaveCount(0);
  const result = await (await page.request.get(base + '/orders/' + order.id)).json();
  expect(result.receipt.status).toBe('cancelled');
  expect(result.shipmentNumber).toBeNull();
});
