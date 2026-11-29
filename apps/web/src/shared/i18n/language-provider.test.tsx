/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from './language-provider';
import { SiteShell } from '../layout/site-shell';

afterEach(() => {
  document.cookie = 'magic_locale=; Max-Age=0; Path=/';
  document.head.innerHTML = '';
});
test('switches both ways on the same URL, preserves children and updates document metadata', () => {
  document.head.innerHTML = '<meta name="description" content="old">';
  const before = window.location.href;
  const view = render(
    <LanguageProvider>
      <SiteShell>
        <input aria-label="Draft" defaultValue="keep me" />
      </SiteShell>
    </LanguageProvider>,
  );
  const draft = screen.getByRole('textbox');
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByText('Handmade. Just for you.')).toBeInTheDocument();
  expect(document.documentElement.lang).toBe('en');
  expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute(
    'href',
    '#main-content',
  );
  expect(screen.getByRole('navigation', { name: 'Main navigation' })).toHaveTextContent(
    'The collection',
  );
  expect(screen.getByRole('link', { name: 'Our bracelets' })).toHaveAttribute('href', '/#story');
  expect(document.title).toContain('handmade');
  expect(document.querySelector('meta')?.content).toContain('Colourful');
  expect(document.cookie).toContain('magic_locale=en');
  expect(window.location.href).toBe(before);
  expect(screen.getByRole('textbox')).toBe(draft);
  expect(draft).toHaveValue('keep me');
  fireEvent.click(screen.getByRole('button', { name: 'Switch to Български' }));
  expect(document.documentElement.lang).toBe('bg');
  expect(document.cookie).toContain('magic_locale=bg');
  view.unmount();
});
test('works when a description tag is absent and initial locale is English', () => {
  render(
    <LanguageProvider initialLocale="en">
      <SiteShell>content</SiteShell>
    </LanguageProvider>,
  );
  expect(screen.getByText('Handmade. Just for you.')).toBeInTheDocument();
});

jest.mock('../../features/store-settings', () => ({ ContactLink: () => null }));
