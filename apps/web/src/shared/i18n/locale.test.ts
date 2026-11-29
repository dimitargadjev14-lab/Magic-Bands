import { normalizeLocale, persistLocale } from './locale';
import { createLanguageInstance } from './instance';
import { createResources } from './resources';

test.each([
  ['en', 'en'],
  ['bg', 'bg'],
  ['de', 'bg'],
  [undefined, 'bg'],
])('normalizes %s', (input, expected) => {
  expect(normalizeLocale(input)).toBe(expected);
});
test.each(['https:', 'http:'])(
  'remembers only a supported preference with cookie attributes on %s',
  (protocol) => {
    const document = { cookie: '' } as Document;
    persistLocale('en', document, protocol);
    expect(document.cookie).toBe(
      `magic_locale=en; Path=/; Max-Age=31536000; SameSite=Lax${protocol === 'https:' ? '; Secure' : ''}`,
    );
  },
);
test('dictionaries have identical nonempty keys and separate instance state', async () => {
  const resources = createResources();
  for (const namespace of ['common', 'catalog', 'auth', 'admin', 'products', 'cart'] as const) {
    expect(Object.keys(resources.en[namespace]).sort()).toEqual(
      Object.keys(resources.bg[namespace]).sort(),
    );
    expect(Object.values(resources.en[namespace]).every((value) => value.trim().length > 0)).toBe(
      true,
    );
    expect(Object.values(resources.bg[namespace]).every((value) => value.trim().length > 0)).toBe(
      true,
    );
  }
  const first = createLanguageInstance('en');
  const second = createLanguageInstance('bg');
  expect(first.t('title')).toContain('handmade');
  expect(second.t('title')).toContain('ръчно');
  first.removeResourceBundle('en', 'catalog');
  expect(first.t('title', { ns: 'catalog' })).toBe(resources.bg.catalog.title);
  expect(createLanguageInstance('en').t('title', { ns: 'catalog' })).toBe(
    resources.en.catalog.title,
  );
  await first.changeLanguage('bg');
  expect(second.language).toBe('bg');
});
