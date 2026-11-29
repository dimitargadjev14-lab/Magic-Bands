/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '../i18n/language-provider';
import { LanguageSwitcher } from '../i18n/language-switcher';
import { Toast } from './toast';
afterEach(() => jest.useRealTimers());
test('success toast pauses for hover and keyboard focus, closes automatically and can be replayed', () => {
  jest.useFakeTimers();
  const { rerender } = render(
    <LanguageProvider>
      <Toast>Saved</Toast>
    </LanguageProvider>,
  );
  const toast = screen.getByRole('status');
  fireEvent.mouseEnter(toast);
  act(() => jest.advanceTimersByTime(9000));
  expect(toast).toBeInTheDocument();
  fireEvent.mouseLeave(toast);
  fireEvent.focus(screen.getByRole('button', { name: 'Затвори известието' }));
  act(() => jest.advanceTimersByTime(9000));
  expect(toast).toBeInTheDocument();
  fireEvent.blur(screen.getByRole('button'));
  act(() => jest.advanceTimersByTime(8000));
  expect(screen.queryByRole('status')).toBeNull();
  rerender(
    <LanguageProvider>
      <Toast key="second">Saved again</Toast>
    </LanguageProvider>,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Saved again');
  fireEvent.click(screen.getByRole('button'));
  expect(screen.queryByRole('status')).toBeNull();
});
test('errors stay until dismissed, stack in the application host and translate close controls', () => {
  jest.useFakeTimers();
  const host = document.createElement('div');
  host.id = 'notifications';
  document.body.append(host);
  render(
    <LanguageProvider>
      <LanguageSwitcher />
      <Toast error>Try again</Toast>
    </LanguageProvider>,
  );
  expect(host).toContainElement(screen.getByRole('alert'));
  act(() => jest.advanceTimersByTime(60000));
  expect(screen.getByRole('alert')).toHaveTextContent('Try again');
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }));
  expect(screen.queryByRole('alert')).toBeNull();
  host.remove();
});
