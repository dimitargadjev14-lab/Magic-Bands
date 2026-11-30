import { test, expect } from './fixtures/test';
test('@account-layout profile actions stay separate, fit the viewport and translate for customer and staff', async ({
  page,
}, info) => {
  for (const role of ['customer', 'superadmin']) {
    await page.goto('/account');
    await page
      .getByLabel('Имейл', { exact: true })
      .fill(`${role}-${info.project.name}@example.test`);
    await page.getByLabel(/Парола/).fill('Admin fixture password 123');
    await page.locator('form').locator('button[type="submit"]').click();
    const logout = page.getByRole('button', { name: 'Изход', exact: true });
    await expect(logout).toBeVisible();
    const orders = page.getByRole('link', { name: 'Поръчки', exact: true });
    await expect(orders).toHaveAttribute('href', '/account/orders');
    await expect(page.getByRole('link', { name: 'Администрация', exact: true })).toHaveCount(
      role === 'customer' ? 0 : 1,
    );
    const actions = await page.locator('.account-actions').boundingBox();
    const footer = await page.locator('.account-footer').boundingBox();
    expect(actions).not.toBeNull();
    expect(footer).not.toBeNull();
    if (!actions || !footer) throw new Error('Account controls are not laid out');
    expect(footer.y).toBeGreaterThanOrEqual(actions.y + actions.height + 16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const url = page.url();
    await page.getByRole('button', { name: 'Превключи на English' }).click();
    await expect(page.getByRole('link', { name: 'Orders', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
    expect(page.url()).toBe(url);
    await page.getByRole('button', { name: 'Switch to Български' }).click();
    await orders.click();
    await expect(page).toHaveURL(/\/account\/orders$/);
    await page.goBack();
    await logout.click();
    await expect(page.getByLabel('Имейл', { exact: true })).toBeVisible();
  }
});
