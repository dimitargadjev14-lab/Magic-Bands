import { useId, useState } from 'react';
import { SearchSelect } from '../../../shared/forms/search-select';
import { ShippingCitySelect } from './shipping-city-select';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import type { ShippingCity, ShippingOffice } from '@magic/contracts';
import type { CheckoutFields } from '../store/checkout.store';
export function CheckoutForm({
  fields,
  change,
  cities,
  offices,
  disabled,
  officesLoading = false,
  errors = {},
  submitted = false,
}: {
  fields: CheckoutFields;
  change: (patch: Partial<CheckoutFields>) => void;
  cities: ShippingCity[];
  offices: ShippingOffice[];
  disabled: boolean;
  officesLoading?: boolean;
  errors?: Record<string, string>;
  submitted?: boolean;
}) {
  const { t } = useTranslation('checkout');
  const { locale } = useLanguage();
  const id = useId();
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const error = (key: string) => (submitted || touched[key]) && errors[key];
  const message = (key: string) =>
    error(key) ? (
      <small className="field-error" id={`${id}-${key}`} role="alert">
        {t(errors[key] as string)}
      </small>
    ) : null;
  return (
    <fieldset
      disabled={disabled}
      className="checkout-fields"
      onBlur={(event) => {
        const name = (event.target as HTMLElement).getAttribute('name') ?? '';
        setTouched((current) => ({ ...current, [name]: true }));
      }}
    >
      <legend>{t('details')}</legend>
      {(['name', 'email', 'phone'] as const).map((key) => (
        <label key={key}>
          {t(key)}
          <input
            required
            name={key}
            aria-label={t(key)}
            maxLength={key === 'phone' ? 13 : key === 'name' ? 120 : 254}
            aria-invalid={Boolean(error(key))}
            aria-describedby={error(key) ? `${id}-${key}` : undefined}
            type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'}
            autoComplete={key === 'phone' ? 'tel' : key}
            value={fields[key]}
            onChange={(e) => change({ [key]: e.target.value })}
          />
          {message(key)}
        </label>
      ))}
      <ShippingCitySelect
        disabled={disabled}
        invalid={Boolean(submitted && errors.cityId)}
        cities={cities}
        value={fields.cityId}
        onChange={(cityId) => change({ cityId, officeCode: '' })}
      />
      {submitted && message('cityId')}
      <label>
        {t('delivery')}
        <select
          disabled={!fields.cityId || disabled}
          value={fields.kind}
          onChange={(e) => change({ kind: e.target.value as 'office' | 'address' })}
        >
          <option value="office">{t('office')}</option>
          <option value="address">{t('address')}</option>
        </select>
      </label>
      {fields.kind === 'office' ? (
        <div>
          <SearchSelect
            label={t('office')}
            value={fields.officeCode}
            disabled={disabled || !fields.cityId || officesLoading}
            invalid={Boolean(submitted && errors.officeCode)}
            change={(officeCode) => change({ officeCode })}
            options={offices.map((office) => ({
              value: office.code,
              label: `${locale === 'bg' ? office.name : office.nameEn} — ${locale === 'bg' ? office.address : office.addressEn}`,
              search: `${office.name} ${office.nameEn} ${office.address} ${office.addressEn}`,
            }))}
          />
          {submitted && message('officeCode')}
        </div>
      ) : (
        (['street', 'number', 'details'] as const).map((key) => (
          <label key={key}>
            {t(key)}
            <input
              name={key}
              aria-label={t(key)}
              disabled={!fields.cityId}
              aria-invalid={Boolean(error(key))}
              aria-describedby={error(key) ? `${id}-${key}` : undefined}
              value={fields[key]}
              onChange={(e) => change({ [key]: e.target.value })}
            />
            {message(key)}
          </label>
        ))
      )}
    </fieldset>
  );
}
