import { expect, test } from '@playwright/test';

test('@language-switch same URL and filter survive switching, with translated products and no new API call', async ({
  page,
}) => {
  let requests = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/products')) requests++;
  });
  await page.goto('/?campaign=demo#collection');
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
  await page.getByRole('searchbox').fill('Лилава');
  const url = page.url();
  const navigations: string[] = [];
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) navigations.push(frame.url());
  });
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByRole('heading', { name: 'Purple bracelet' })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Search bracelets' })).toHaveValue('Лилава');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Magic Bands — handmade bracelets');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    'Colourful elastic bracelets, made with care.',
  );
  expect(page.url()).toBe(url);
  expect(navigations).toEqual([]);
  expect(requests).toBe(1);
  await page.getByRole('button', { name: 'Switch to Български' }).click();
  await expect(page.getByRole('heading', { name: 'Лилава гривна' })).toBeVisible();
});
test('@language-persistence reload and server rendering respect the saved cookie', async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: 'magic_locale', value: 'en', url: 'http://localhost:3100' }]);
  const response = await page.goto('/');
  expect(await response?.text()).toContain('lang="en"');
  await expect(page.getByRole('heading', { name: 'Purple bracelet' })).toBeVisible();
  await expect(
    page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Purple bracelet', exact: true }) })
      .getByText(/€1.20/),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole('searchbox', { name: 'Search bracelets' })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /^http:\/\/localhost:3100\/?$/,
  );
  await expect(page.locator('link[hreflang]')).toHaveCount(0);
});
test('@language-fallback invalid preference falls back and error/empty states translate', async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: 'magic_locale', value: 'de', url: 'http://localhost:3100' }]);
  await page.route('**/products', (route) => route.abort(), { times: 1 });
  await page.goto('/');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Каталогът');
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'The collection could not be loaded.',
  );
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Purple bracelet' })).toBeVisible();
  await page.getByRole('searchbox').fill('not-a-product');
  await expect(page.getByRole('status')).toHaveText('No bracelets found.');
});
