/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SiteShell } from './site-shell';
import { LanguageProvider } from '../i18n/language-provider';
jest.mock('../../features/store-settings', () => ({ ContactLink: () => null }));
test('mobile navigation opens a native dialog and closes on in-page navigation', () => {
  document.cookie = 'magic_locale=bg';
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
  };
  render(
    <SiteShell>
      <main>Content</main>
    </SiteShell>,
    { wrapper: LanguageProvider },
  );
  const open = screen.getByRole('button', { name: 'Основна навигация' });
  fireEvent.click(open);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'Колекцията' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(open);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'За гривните' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(open);
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
