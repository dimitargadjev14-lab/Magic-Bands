import { expect, test } from './fixtures/test';

test('@auth-pending login and reset keep button geometry, visible spinner and useful navigation', async ({
  page,
}, info) => {
  await page.goto('/account');
  const options = page.getByRole('navigation', { name: 'Действия за профила' });
  await expect(page.getByRole('button', { name: 'Вход', exact: true })).toHaveCount(1);
  await expect(options.getByRole('button', { name: 'Вход', exact: true })).toHaveCount(0);
  for (const mode of ['login', 'reset'] as const) {
    if (mode === 'reset') {
      await options.getByRole('button', { name: 'Забравена парола' }).click();
      await expect(options.getByRole('button', { name: 'Вход', exact: true })).toBeVisible();
    }
    await page.getByLabel('Имейл', { exact: true }).fill('layout@example.test');
    if (mode === 'login') await page.getByLabel(/Парола/).fill('valid length password 123');
    const button = page.locator('form button[type="submit"]');
    await expect(button).toBeEnabled();
    const before = await button.boundingBox();
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const endpoint = mode === 'login' ? '**/auth/login' : '**/auth/request-reset';
    await page.route(endpoint, async (route) => {
      await held;
      await route.abort();
    });
    try {
      await button.click();
      await expect(button).toHaveAttribute('aria-busy', 'true');
      await expect(button).toBeDisabled();
      await expect(button.getByRole('status')).toBeVisible();
      const after = await button.boundingBox();
      expect(after?.height).toBe(before?.height);
      expect(after?.width).toBe(before?.width);
      const style = await button.locator('.loading-indicator').evaluate((element) => {
        const box = getComputedStyle(element);
        const indicator = element.querySelector('.spinner');
        if (!indicator) throw new Error('Missing spinner');
        const spinner = getComputedStyle(indicator);
        return {
          padding: box.padding,
          background: box.backgroundColor,
          width: parseFloat(spinner.width),
          height: parseFloat(spinner.height),
          color: spinner.borderTopColor,
          text: box.color,
        };
      });
      expect(style.padding).toBe('0px');
      expect(style.background).toBe('rgba(0, 0, 0, 0)');
      expect(style.width).toBeGreaterThanOrEqual(14);
      expect(style.height).toBe(style.width);
      expect(style.color).toBe(style.text);
      await expect(button).toHaveCSS('opacity', '1');
      await page.screenshot({ path: info.outputPath(`${mode}-pending.png`), fullPage: true });
    } finally {
      release();
    }
    await expect(page.locator('#notifications').getByRole('alert')).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(button.getByRole('status')).toHaveCount(0);
    expect((await button.boundingBox())?.height).toBe(before?.height);
    await page.unroute(endpoint);
  }
  await options.getByRole('button', { name: 'Вход', exact: true }).click();
  await expect(options.getByRole('button', { name: 'Вход', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.locator('form button[type="submit"]')).toHaveAccessibleName('Sign in');
});
