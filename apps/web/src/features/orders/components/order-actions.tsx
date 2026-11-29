import { useTranslation } from 'react-i18next';
import type { OrderCommand, OrderDetail } from '@magic/contracts';
import type { useOrders } from '../hooks/use-orders';
export function availableActions(order: OrderDetail): OrderCommand['action'][] {
  const { status, paymentStatus, shipmentStatus } = order.receipt;
  const actions: OrderCommand['action'][] = [];
  if (status === 'pending') actions.push('confirm');
  if (status === 'confirmed') actions.push('prepare');
  if (['pending', 'confirmed', 'preparing'].includes(status) && shipmentStatus === 'unprepared')
    actions.push('cancel');
  if (['confirmed', 'preparing'].includes(status)) actions.push(...shipmentActions(shipmentStatus));
  if (status === 'preparing' && shipmentStatus === 'ready') actions.push('ship');
  if (status === 'shipped') actions.push('deliver', 'return');
  if (status === 'delivered') actions.push('return');
  if (['delivered', 'returned'].includes(status) && paymentStatus === 'unpaid')
    actions.push('paid');
  if (status === 'returned' && paymentStatus === 'paid') actions.push('refund');
  if (shipmentStatus === 'ready') actions.push('track');
  return actions;
}
export function OrderActions({
  state,
  order,
}: {
  state: ReturnType<typeof useOrders>;
  order: OrderDetail;
}) {
  const { t } = useTranslation('orders');
  const actions = availableActions(order);
  return (
    <form
      className="order-actions"
      onSubmit={(e) => {
        e.preventDefault();
        state.mutation.mutate();
      }}
    >
      <h3>{t('action')}</h3>
      {order.receipt.shipmentStatus === 'uncertain' && <p role="alert">{t('uncertain')}</p>}
      <label>
        {t('action')}
        <select
          value={actions.includes(state.action) ? state.action : ''}
          onChange={(e) => state.edit({ action: e.target.value as OrderCommand['action'] })}
          required
        >
          <option value="" disabled>
            {t('choose')}
          </option>
          {actions.map((action) => (
            <option key={action} value={action}>
              {t(`actions.${action}`)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('note')}
        <textarea
          minLength={3}
          maxLength={500}
          required
          value={state.note}
          onChange={(e) => state.edit({ note: e.target.value })}
        />
      </label>
      {state.action === 'reconcile' && (
        <label>
          {t('shipmentNumber')}
          <input
            required
            pattern="[0-9]{5,30}"
            value={state.shipmentNumber}
            onChange={(e) => state.edit({ shipmentNumber: e.target.value })}
          />
        </label>
      )}
      {state.action === 'return' && (
        <label>
          <input
            type="checkbox"
            checked={state.restock}
            onChange={(e) => state.edit({ restock: e.target.checked })}
          />
          {t('restock')}
        </label>
      )}
      {state.action === 'clear_label' && <p>{t('clearLabelHelp')}</p>}
      {['paid', 'refund'].includes(state.action) && (
        <p>{t('moneyHelp', { amount: (order.receipt.subtotalCents / 100).toFixed(2) })}</p>
      )}
      <button disabled={state.mutation.isPending || !actions.includes(state.action)}>
        {t('apply')}
      </button>
    </form>
  );
}

function shipmentActions(
  status: OrderDetail['receipt']['shipmentStatus'],
): OrderCommand['action'][] {
  if (status === 'unprepared') return ['label'];
  if (status === 'uncertain') return ['reconcile', 'clear_label'];
  return [];
}
