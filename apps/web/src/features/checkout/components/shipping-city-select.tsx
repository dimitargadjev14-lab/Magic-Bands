import { useTranslation } from 'react-i18next';
import type { ShippingCity } from '@magic/contracts';
import { useLanguage } from '../../../shared/i18n/use-language';
import { SearchSelect } from '../../../shared/forms/search-select';
export function ShippingCitySelect({
  cities,
  value,
  onChange,
  disabled = false,
  invalid = false,
}: {
  cities: ShippingCity[];
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const { t } = useTranslation('checkout');
  const { locale } = useLanguage();
  return (
    <SearchSelect
      label={t('city')}
      value={String(value)}
      disabled={disabled}
      invalid={invalid}
      change={(value) => onChange(Number(value))}
      options={cities.map((city) => ({
        value: String(city.id),
        label: `${locale === 'bg' ? city.name : city.nameEn} (${city.postCode})`,
        search: `${city.name} ${city.nameEn} ${city.postCode}`,
      }))}
    />
  );
}
