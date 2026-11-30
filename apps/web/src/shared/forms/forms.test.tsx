/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { SearchSelect } from './search-select';
import { PasswordField } from './password-field';
import { Loading } from '../feedback/loading';
import { LanguageProvider } from '../i18n/language-provider';
beforeEach(() => {
  document.cookie = 'magic_locale=bg';
});
test('search select bounds results, supports keyboard selection, escape, blur and disabled state', () => {
  const change = jest.fn();
  const options = Array.from({ length: 80 }, (_, i) => ({
    value: String(i),
    label: `City ${i}`,
    search: `City ${i}`,
  }));
  const { rerender } = render(
    <SearchSelect label="City" value="missing" options={options} change={change} />,
    { wrapper: LanguageProvider },
  );
  const trigger = screen.getByRole('combobox', { name: 'City' });
  const triggerPointer = createEvent.mouseDown(trigger);
  fireEvent(trigger, triggerPointer);
  expect(triggerPointer.defaultPrevented).toBe(true);
  fireEvent.click(trigger);
  expect(screen.getAllByRole('option')).toHaveLength(50);
  const option = screen.getByRole('option', { name: 'City 0' });
  const pointer = createEvent.mouseDown(option);
  fireEvent(option, pointer);
  expect(pointer.defaultPrevented).toBe(true);
  const search = screen.getByRole('combobox', { name: 'Търси: City' });
  fireEvent.keyDown(search, { key: 'ArrowUp' });
  fireEvent.keyDown(search, { key: 'ArrowDown' });
  fireEvent.keyDown(search, { key: 'Enter' });
  expect(change).toHaveBeenCalledWith('1');
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  fireEvent.change(screen.getByRole('combobox', { name: 'Търси: City' }), {
    target: { value: 'no match' },
  });
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Търси: City' }), { key: 'Enter' });
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Търси: City' }), { key: 'ArrowDown' });
  expect(screen.getByRole('status')).toHaveTextContent('Няма резултати');
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Търси: City' }), { key: 'Escape' });
  fireEvent.click(trigger);
  fireEvent.keyDown(screen.getByRole('combobox', { name: 'Търси: City' }), { key: 'Tab' });
  fireEvent.blur(screen.getByRole('combobox', { name: 'Търси: City' }), { relatedTarget: trigger });
  expect(trigger).toHaveAttribute('aria-expanded', 'true');
  fireEvent.blur(trigger, { relatedTarget: null });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(trigger);
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(trigger);
  rerender(
    <SearchSelect label="City" value="1" options={options} change={change} disabled invalid />,
  );
  expect(trigger).toBeDisabled();
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
});
test('password visibility preserves value, exposes state and respects disabled input', () => {
  const { rerender } = render(
    <label>
      Password
      <PasswordField defaultValue="private-password" />
    </label>,
    { wrapper: LanguageProvider },
  );
  const input = screen.getByLabelText('Password');
  expect(input).toHaveAttribute('type', 'password');
  fireEvent.click(screen.getByRole('button', { name: 'Покажи паролата' }));
  expect(input).toHaveAttribute('type', 'text');
  expect(input).toHaveValue('private-password');
  fireEvent.click(screen.getByRole('button', { name: 'Скрий паролата' }));
  expect(input).toHaveAttribute('type', 'password');
  rerender(<PasswordField disabled />);
  expect(screen.getByRole('button')).toBeDisabled();
});
test('loading exposes a readable status with a visual spinner', () => {
  render(<Loading />, { wrapper: LanguageProvider });
  expect(screen.getByRole('status')).toHaveTextContent('Зареждане');
  expect(screen.getByRole('status').querySelector('.spinner')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
});
