import { useTranslation } from 'react-i18next';
import type { OrderDetail } from '@magic/contracts';
import type { useOrders } from '../hooks/use-orders';
export function CustomerOrderActions({
  state,
  order,
}: {
  state: ReturnType<typeof useOrders>;
  order: OrderDetail;
}) {
  const { t } = useTranslation('orders');
  const eligible = ['pending', 'confirmed', 'preparing'].includes(order.receipt.status);
  if (!eligible) return null;
  if (order.receipt.shipmentStatus === 'uncertain') return <p role="alert">{t('cancelReview')}</p>;
  return (
    <button
      className="button-secondary"
      disabled={state.mutation.isPending}
      onClick={() => {
        if (window.confirm(t('cancelConfirm', { number: order.receipt.publicNumber })))
          state.mutation.mutate({ action: 'cancel', note: t('cancelNote') });
      }}
    >
      {t('cancelOwn')}
    </button>
  );
}
