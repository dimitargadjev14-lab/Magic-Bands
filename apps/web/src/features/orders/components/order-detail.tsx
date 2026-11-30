import { formatDate } from '../../../shared/i18n/format';
import { useTranslation } from 'react-i18next';
import type { OrderDetail as Detail } from '@magic/contracts';
import { useLanguage } from '../../../shared/i18n/use-language';
import { CheckoutSummary } from '../../checkout/index';
export function OrderDetail({ order }: { order: Detail }) {
  const { t } = useTranslation('orders');
  const { locale } = useLanguage();
  const { receipt, input } = order;
  return (
    <section className="order-detail">
      <h2>
        {t('detail')} {receipt.publicNumber}
      </h2>
      <p>
        {t(`status.${receipt.status}`)} · {t(`payment.${receipt.paymentStatus}`)}
      </p>
      <p>
        {input.contact.name} · {input.contact.email} · {input.contact.phone}
      </p>
      <p>
        {t('city')}: {input.delivery.cityId} ·{' '}
        {input.delivery.kind === 'office'
          ? `${t('office')}: ${input.delivery.officeCode}`
          : `${input.delivery.street} ${input.delivery.number} ${input.delivery.details}`}
      </p>
      {order.shipmentNumber && (
        <p>
          {t('shipmentNumber')}: {order.shipmentNumber}
        </p>
      )}
      {order.tracking && (
        <p>
          {order.tracking[locale]} · {formatDate(order.tracking.checkedAt, locale)}
        </p>
      )}
      <CheckoutSummary value={receipt} />
      {order.history.length > 0 && (
        <>
          <h3>{t('history')}</h3>
          <ol>
            {order.history.map((entry) => (
              <li key={entry.id}>
                {formatDate(entry.createdAt, locale)} · {t(`actions.${entry.action}`)} ·{' '}
                {entry.note} · {entry.actorId}
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
