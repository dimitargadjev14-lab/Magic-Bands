/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import Page from '../../../app/preview/page';
import { PreviewShell } from '../../shared/layout/preview-shell';
import { LanguageProvider } from '../../shared/i18n/language-provider';
test('public landing has localized content, login and no catalog or registration', () => {
  render(
    <LanguageProvider>
      <PreviewShell>
        <Page />
      </PreviewShell>
    </LanguageProvider>,
  );
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Подготвяме нещо хубаво');
  expect(screen.getByRole('link', { name: /Вход за/ })).toHaveAttribute('href', '/account');
  expect(screen.queryByRole('link', { name: 'Количка' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Good things are on their way',
  );
  expect(screen.getByRole('link', { name: /Sign in to preview/ })).toHaveAttribute(
    'href',
    '/account',
  );
});
