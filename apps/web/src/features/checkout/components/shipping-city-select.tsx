import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { ShippingCity } from '@magic/contracts';
import { useLanguage } from '../../../shared/i18n/use-language';
import { useCitySearch } from '../hooks/use-city-search';

export function ShippingCitySelect({
  cities,
  value,
  onChange,
}: {
  cities: ShippingCity[];
  value: number;
  onChange: (value: number) => void;
}) {
  const { t } = useTranslation('checkout');
  const { locale } = useLanguage();
  const result = useCitySearch(cities, value);
  const hintId = useId();
  return (
    <>
      <label>
        {t('citySearch')}
        <input
          type="search"
          value={result.search}
          maxLength={100}
          aria-describedby={hintId}
          onChange={(event) => result.change(event.target.value)}
        />
      </label>
      <p id={hintId} role="status" className="city-search-hint">
        {t('cityMatches', { count: result.count })}
      </p>
      <label>
        {t('city')}
        <select value={value} onChange={(event) => onChange(Number(event.target.value))}>
          <option value={0}>{t('choose')}</option>
          {result.options.map((city) => (
            <option key={city.id} value={city.id}>
              {locale === 'bg' ? city.name : city.nameEn} ({city.postCode})
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
