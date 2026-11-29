import type { QuoteLine } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
export function CartLine({
  line,
  observed,
  quantity,
  remove,
}: {
  line: QuoteLine;
  observed: number;
  quantity: (value: number) => void;
  remove: () => void;
}) {
  const { t } = useTranslation('cart');
  const { locale } = useLanguage();
  const price = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
  return (
    <article className="cart-line">
      <h2>{line.names[locale]}</h2>
      <p>{line.variantNames[locale]}</p>
      {line.item.customization && (
        <p>
          {t('bands', { count: line.item.customization.loops })} ·{' '}
          {line.item.customization.colors.map((color) => t(color)).join(', ')}
        </p>
      )}
      <p>
        {price.format(line.unitCents / 100)} × {line.item.quantity}
      </p>
      {line.unitCents !== observed && !line.issue && <p role="status">{t('priceChanged')}</p>}
      {line.issue && (
        <p role="alert">
          {t(line.issue)} {line.issue === 'quantity' && t('available', { count: line.available })}
        </p>
      )}
      <div className="cart-actions">
        <button
          aria-label={t('decrease')}
          disabled={line.item.quantity <= 1}
          onClick={() => quantity(line.item.quantity - 1)}
        >
          −
        </button>
        <span aria-label={t('quantityLabel')}>{line.item.quantity}</span>
        <button
          aria-label={t('increase')}
          disabled={line.item.quantity >= 99}
          onClick={() => quantity(line.item.quantity + 1)}
        >
          +
        </button>
        <button onClick={remove}>{t('remove')}</button>
      </div>
    </article>
  );
}
