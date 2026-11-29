import { renderToStaticMarkup } from 'react-dom/server';
import RootLayout, { generateMetadata } from './layout';
import sitemap from './sitemap';
import { cookies } from 'next/headers';

jest.mock('next/headers', () => ({ cookies: jest.fn() }));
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
    expect(metadata.alternates).toEqual({ canonical: '/' });
  },
);
test('sitemap contains one canonical URL, not locale aliases', () => {
  process.env.SITE_URL = 'https://magic.example';
  expect(sitemap()).toEqual([{ url: 'https://magic.example/' }]);
  delete process.env.SITE_URL;
  expect(sitemap()).toEqual([{ url: 'http://localhost:3100/' }]);
});
