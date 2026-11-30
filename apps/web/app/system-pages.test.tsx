/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import NotFound from './not-found';
import ErrorPage from './error';
import GlobalError from './global-error';
import AccountLayout, { metadata as account } from './account/layout';
import AdminLayout, { metadata as admin } from './admin/layout';
import CartLayout, { metadata as cart } from './cart/layout';
import CheckoutLayout, { metadata as checkout } from './checkout/layout';
import { LanguageProvider } from '../src/shared/i18n/language-provider';
import { LanguageSwitcher } from '../src/shared/i18n/language-switcher';
import { localizedMetadata } from '../src/shared/i18n/site-metadata';
import robots from './robots';

test('unknown routes provide translated recovery without exposing an error', () => {
  render(
    <LanguageProvider>
      <LanguageSwitcher />
      <NotFound />
    </LanguageProvider>,
  );
  expect(screen.getByRole('heading')).toHaveTextContent('Страницата не е намерена');
  expect(screen.queryByRole('button', { name: 'Опитай отново' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByRole('heading')).toHaveTextContent('Page not found');
  expect(screen.getByRole('link', { name: 'Back to the store' })).toHaveAttribute('href', '/');
});
test('route failure offers retry and language switching without displaying raw error data', () => {
  const reset = jest.fn();
  render(
    <LanguageProvider>
      <LanguageSwitcher />
      <ErrorPage error={new Error('private-token')} reset={reset} />
    </LanguageProvider>,
  );
  expect(screen.getByRole('heading')).toHaveTextContent('Нещо се обърка');
  fireEvent.click(screen.getByRole('button', { name: 'Опитай отново' }));
  expect(reset).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByRole('heading')).toHaveTextContent('Something went wrong');
  expect(document.body).not.toHaveTextContent('private-token');
});
test('global boundary works without providers or layout and retries without disclosing errors', () => {
  const reset = jest.fn();
  const element = GlobalError({ error: new Error('secret'), reset });
  expect(element.type).toBe('html');
  expect(element.props.lang).toBe('bg');
  const content = element.props.children.props.children;
  expect(content[1].props.content).toBe('noindex, nofollow');
  render(content[2]);
  expect(screen.getByText('This page could not load.')).toBeInTheDocument();
  expect(document.body).not.toHaveTextContent('secret');
  fireEvent.click(screen.getByRole('button'));
  expect(reset).toHaveBeenCalledTimes(1);
});
test.each([
  [AccountLayout, account],
  [AdminLayout, admin],
  [CartLayout, cart],
  [CheckoutLayout, checkout],
] as const)('private route layout retains content and prevents indexing', (Layout, metadata) => {
  const child = <p>Private content</p>;
  expect(Layout({ children: child })).toBe(child);
  expect(metadata.robots).toEqual({ index: false, follow: false });
});
test('robots allow only production crawling and advertise the canonical sitemap', () => {
  const previous = process.env.APP_ENV;
  const previousUrl = process.env.SITE_URL;
  try {
    for (const env of ['staging', 'development', undefined]) {
      if (env) process.env.APP_ENV = env;
      else delete process.env.APP_ENV;
      expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
      expect(localizedMetadata('bg').robots).toEqual({ index: false, follow: true });
    }
    process.env.APP_ENV = 'production';
    process.env.SITE_URL = 'https://store.example';
    expect(robots()).toEqual({
      rules: {
        userAgent: '*',
        allow: ['/', '/api/media/'],
        disallow: ['/api/', '/admin', '/account', '/cart', '/checkout'],
      },
      sitemap: 'https://store.example/sitemap.xml',
    });
    expect(localizedMetadata('en').robots).toEqual({ index: true, follow: true });
  } finally {
    if (previous === undefined) delete process.env.APP_ENV;
    else process.env.APP_ENV = previous;
    if (previousUrl === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = previousUrl;
  }
});
