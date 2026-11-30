import { expect, test } from './fixtures/test';

test('@storefront-navigation skip link, collection and story work in both languages', async ({
  page,
}) => {
  await page.goto('/');
  const skip = page.getByRole('link', { name: 'Към съдържанието' });
  await skip.focus();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('link', { name: 'Разгледай колекцията' }).click();
  await expect(page).toHaveURL(/#catalog$/);
  await expect(page.getByRole('searchbox')).toBeInViewport();
  if (await page.getByRole('button', { name: /Основна навигация|Main navigation/ }).isVisible())
    await page.getByRole('button', { name: /Основна навигация|Main navigation/ }).click();
  await page
    .getByRole('navigation')
    .filter({ visible: true })
    .getByRole('link', { name: 'За гривните' })
    .click();
  await expect(page).toHaveURL(/#story$/);
  await expect(
    page.getByRole('heading', { name: 'Малки детайли. Твое настроение.' }),
  ).toBeInViewport();
  await page.getByRole('button', { name: 'Превключи на English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Colour for every day.');
  if (await page.getByRole('button', { name: /Основна навигация|Main navigation/ }).isVisible())
    await page.getByRole('button', { name: /Основна навигация|Main navigation/ }).click();
  await page
    .getByRole('navigation')
    .filter({ visible: true })
    .getByRole('link', { name: 'The collection' })
    .click();
  await expect(page.getByRole('searchbox', { name: 'Search bracelets' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('@storefront-states loading and long product names remain readable on narrow screens', async ({
  page,
}) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const name = 'Ръчно изработена гривна с много дълго име '.repeat(5);
  await page.route('**/products', async (route) => {
    await gate;
    await route.fulfill({
      json: [
        { id: '00000000-0000-4000-8000-000000000001', name, priceCents: 120, currency: 'EUR' },
      ],
    });
  });
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText('Зареждане на каталога…');
  release();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.getByText('Илюстрация · снимка предстои')).toBeVisible();
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('searchbox').fill('no match');
  await expect(page.getByRole('status')).toHaveText('Няма намерени гривни.');
});
