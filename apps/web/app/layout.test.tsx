import { renderToStaticMarkup } from 'react-dom/server';
import RootLayout, { metadata } from './layout';
test('root layout carries language, navigation and metadata', () => {
  const html = renderToStaticMarkup(
    <RootLayout>
      <p>Body</p>
    </RootLayout>,
  );
  expect(html).toContain('lang="bg"');
  expect(html).toContain('Body');
  expect(html).toContain('Magic bands');
  expect(metadata.title).toContain('Magic Bands');
});
