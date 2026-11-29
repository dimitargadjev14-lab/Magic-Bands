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
}: {
  fields: CheckoutFields;
  change: (patch: Partial<CheckoutFields>) => void;
  cities: ShippingCity[];
  offices: ShippingOffice[];
  disabled: boolean;
}) {
  const { t } = useTranslation('checkout');
  const { locale } = useLanguage();
  return (
    <fieldset disabled={disabled} className="checkout-fields">
      <legend>{t('details')}</legend>
      {(['name', 'email', 'phone'] as const).map((key) => (
        <label key={key}>
          {t(key)}
          <input
            required
            type={key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text'}
            autoComplete={key === 'phone' ? 'tel' : key}
            value={fields[key]}
            onChange={(e) => change({ [key]: e.target.value })}
          />
        </label>
      ))}
      <label>
        {t('city')}
        <select
          value={fields.cityId}
          onChange={(e) => change({ cityId: Number(e.target.value), officeCode: '' })}
        >
          <option value={0}>{t('choose')}</option>
          {cities.map((city) => (
            <option key={city.id} value={city.id}>
              {locale === 'bg' ? city.name : city.nameEn} ({city.postCode})
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('delivery')}
        <select
          value={fields.kind}
          onChange={(e) => change({ kind: e.target.value as 'office' | 'address' })}
        >
          <option value="office">{t('office')}</option>
          <option value="address">{t('address')}</option>
        </select>
      </label>
      {fields.kind === 'office' ? (
        <label>
          {t('office')}
          <select
            value={fields.officeCode}
            onChange={(e) => change({ officeCode: e.target.value })}
          >
            <option value="">{t('choose')}</option>
            {offices.map((office) => (
              <option key={office.code} value={office.code}>
                {locale === 'bg' ? office.name : office.nameEn} —{' '}
                {locale === 'bg' ? office.address : office.addressEn}
              </option>
            ))}
          </select>
        </label>
      ) : (
        (['street', 'number', 'details'] as const).map((key) => (
          <label key={key}>
            {t(key)}
            <input value={fields[key]} onChange={(e) => change({ [key]: e.target.value })} />
          </label>
        ))
      )}
    </fieldset>
  );
}
