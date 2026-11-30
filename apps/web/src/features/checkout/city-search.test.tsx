/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import { ShippingCitySelect } from './components/shipping-city-select';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { LanguageSwitcher } from '../../shared/i18n/language-switcher';
test('city search lives inside dropdown, searches bilingual names and preserves selection labels', () => {
  document.cookie = 'magic_locale=bg';
  const change = jest.fn();
  const cities = [{ id: 41, name: 'София', nameEn: 'Sofia', postCode: '1000' }];
  render(
    <LanguageProvider>
      <LanguageSwitcher />
      <ShippingCitySelect cities={cities} value={41} onChange={change} />
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByRole('combobox', { name: 'Населено място' }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Търси: Населено място' }), {
    target: { value: 'Sofia' },
  });
  fireEvent.click(screen.getByRole('option', { name: 'София (1000)' }));
  expect(change).toHaveBeenCalledWith(41);
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByRole('combobox', { name: 'City / village' })).toHaveTextContent(
    'Sofia (1000)',
  );
});
