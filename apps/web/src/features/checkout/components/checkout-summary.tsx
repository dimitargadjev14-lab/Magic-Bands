'use client';
import type { CheckoutQuote, OrderReceipt } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
export function CheckoutSummary({ value }: { value: CheckoutQuote | OrderReceipt }) {
  const { t } = useTranslation('checkout');
  const { locale } = useLanguage();
  const money = (cents: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(cents / 100);
  return (
    <section className="order-summary" aria-label={t('summary')}>
      <h2>{t('summary')}</h2>
      {value.mode === 'demo' && (
        <p role="status" className="checkout-demo">
          {t('demo')}
        </p>
      )}
      <ul>
        {value.lines.map((line) => (
          <li key={line.key}>
            {line.names[locale]} —{' '}
            {line.item.customization
              ? `${t('cart:bands', { count: line.item.customization.loops })} · ${line.item.customization.colors.map((color) => t('cart:' + color)).join(', ')}`
              : line.variantNames[locale]}{' '}
            × {line.item.quantity}: {money(line.unitCents * line.item.quantity)}
          </li>
        ))}
      </ul>
      <p>
        {t('subtotal')}: {money(value.subtotalCents)}
      </p>
      <p>
        {t('shipping')}: {money(value.shippingCents)}
      </p>
      <p className="product-price">
        {t('total')}: {money(value.totalCents)}
      </p>
      <p>{t('cod')}</p>
    </section>
  );
}
