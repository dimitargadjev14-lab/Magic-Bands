import { test, expect } from './fixtures/test';
const headers = { Origin: 'http://localhost:3100' };
test('@fixture-isolation reset removes mutations to settings, identities and catalog before the next scenario', async ({
  request,
}, info) => {
  async function login(role: string) {
    expect(
      (
        await request.post('http://localhost:4100/auth/login', {
          headers,
          data: {
            email: `${role}-${info.project.name}@example.test`,
            password: 'Admin fixture password 123',
          },
        })
      ).ok(),
    ).toBe(true);
  }
  await login('superadmin');
  expect(
    (
      await request.patch('http://localhost:4100/admin/settings', {
        headers,
        data: { contactEmail: 'dirty@example.test' },
      })
    ).ok(),
  ).toBe(true);
  const product = await (
    await request.get('http://localhost:4100/products/00000000-0000-4000-8000-000000000001')
  ).json();
  expect(
    (
      await request.post('http://localhost:4100/admin/products/' + product.id + '/archive', {
        headers,
        data: { revision: product.revision },
      })
    ).ok(),
  ).toBe(true);
  let limited = 0;
  for (let hit = 0; hit < 121; hit++)
    limited = (await request.get('http://localhost:4100/store-settings')).status();
  expect(limited).toBe(429);
  expect(
    (
      await request.post('http://localhost:4100/__test/reset', {
        headers: { 'X-Magic-Test': 'isolated-local-e2e' },
      })
    ).ok(),
  ).toBe(true);
  expect((await request.get('http://localhost:4100/identity/me')).status()).toBe(401);
  expect(
    (await (await request.get('http://localhost:4100/store-settings')).json()).contactEmail,
  ).toBeNull();
  expect((await request.get('http://localhost:4100/products/' + product.id)).status()).toBe(200);
  await login('customer');
  expect((await (await request.get('http://localhost:4100/identity/me')).json()).role).toBe(
    'customer',
  );
  const orders = await (await request.get('http://localhost:4100/orders')).json();
  expect(orders.total).toBe(12);
});
