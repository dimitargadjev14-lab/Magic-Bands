/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ShippingCity } from '@magic/contracts';
import { useCitySearch } from './hooks/use-city-search';
import { ShippingCitySelect } from './components/shipping-city-select';
import { LanguageProvider } from '../../shared/i18n/language-provider';
import { LanguageSwitcher } from '../../shared/i18n/language-switcher';

const cities: ShippingCity[] = Array.from({ length: 5500 }, (_, index) => ({
  id: index + 1,
  name: `Място ${index}`,
  nameEn: `City ${index}`,
  postCode: String(index),
}));
cities[5499] = { id: 5500, name: 'София', nameEn: 'Sofia', postCode: '1000' };

test('bounds large lists, searches both languages/postcodes and retains a selected city', () => {
  const { result, rerender } = renderHook(({ selected }) => useCitySearch(cities, selected), {
    initialProps: { selected: 0 },
  });
  expect(result.current.options).toHaveLength(50);
  expect(result.current.count).toBe(5500);
  rerender({ selected: 5500 });
  expect(result.current.options).toHaveLength(51);
  expect(result.current.options[0]?.id).toBe(5500);
  act(() => result.current.change('  SOFIA  '));
  expect(result.current.options).toEqual([cities[5499]]);
  expect(result.current.count).toBe(1);
  act(() => result.current.change('СОФИЯ'));
  expect(result.current.count).toBe(1);
  act(() => result.current.change('1000'));
  expect(result.current.options).toContain(cities[5499]);
  act(() => result.current.change('no match'));
  expect(result.current.count).toBe(0);
  expect(result.current.options).toEqual([cities[5499]]);
  rerender({ selected: 0 });
  expect(result.current.options).toEqual([]);
});

test('search and selection are labelled, keyboard-native and preserved across locale changes', () => {
  document.cookie = 'magic_locale=bg';
  const onChange = jest.fn();
  render(
    <LanguageProvider>
      <LanguageSwitcher />
      <ShippingCitySelect cities={cities} value={0} onChange={onChange} />
    </LanguageProvider>,
  );
  const search = screen.getByRole('searchbox');
  expect(search).toHaveAccessibleName('Търси населено място или пощенски код');
  expect(search).toHaveAccessibleDescription(/Намерени: 5500/);
  fireEvent.change(search, { target: { value: 'Sofia' } });
  expect(screen.getAllByRole('option')).toHaveLength(2);
  expect(screen.getByRole('option', { name: 'София (1000)' })).toBeVisible();
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '5500' } });
  expect(onChange).toHaveBeenCalledWith(5500);
  fireEvent.click(screen.getByRole('button', { name: 'Превключи на English' }));
  expect(screen.getByRole('searchbox')).toHaveValue('Sofia');
  expect(screen.getByRole('option', { name: 'Sofia (1000)' })).toBeVisible();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'absent' } });
  expect(screen.getByRole('status')).toHaveTextContent('Matches: 0');
  expect(screen.getAllByRole('option')).toHaveLength(1);
});
