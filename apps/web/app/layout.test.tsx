import { renderToStaticMarkup } from 'react-dom/server';
import RootLayout, { generateMetadata } from './layout';
import sitemap from './sitemap';
import { cookies, headers } from 'next/headers';

jest.mock('../src/shared/api/server-client', () => ({
  createServerClient: () => ({
    listProducts: jest.fn().mockResolvedValue([{ id: 'product-id' }]),
  }),
}));
jest.mock('next/headers', () => ({
  cookies: jest.fn(),
  headers: jest.fn().mockResolvedValue(new Headers()),
}));
test.each([undefined, 'en', 'unsupported'])(
  'renders request locale %s without language routes',
  async (locale) => {
    jest
      .mocked(cookies)
      .mockResolvedValue({ get: () => (locale ? { value: locale } : undefined) } as never);
    const html = renderToStaticMarkup(await RootLayout({ children: <p>Body</p> }));
    expect(html).toContain(`lang="${locale === 'en' ? 'en' : 'bg'}"`);
    expect(html).toContain(
      locale === 'en' ? 'Handmade. Just for you.' : 'Ръчно изработено. За теб.',
    );
    expect(html).toContain('Body');
    expect(html).toContain('Magic bands');
    const metadata = await generateMetadata();
    expect(metadata.title).toContain(locale === 'en' ? 'handmade' : 'ръчно');
    expect(metadata.alternates).toBeUndefined();
    expect(metadata.robots).toEqual({ index: false, follow: true });
  },
);
test('sitemap contains public product URLs without locale aliases', async () => {
  process.env.SITE_URL = 'https://magic.example';
  expect(await sitemap()).toEqual([
    { url: 'https://magic.example/' },
    { url: 'https://magic.example/products/product-id' },
  ]);
  delete process.env.SITE_URL;
  expect(await sitemap()).toEqual([
    { url: 'http://localhost:3100/' },
    { url: 'http://localhost:3100/products/product-id' },
  ]);
});

test('public preview layout contains no store navigation or contact requests', async () => {
  jest.mocked(headers).mockResolvedValue(new Headers({ 'x-magic-preview': '1' }) as never);
  const html = renderToStaticMarkup(await RootLayout({ children: <p>Preview</p> }));
  expect(html).toContain('good little things');
  expect(html).not.toContain('href="/cart"');
  expect(html).toContain('Preview');
});
