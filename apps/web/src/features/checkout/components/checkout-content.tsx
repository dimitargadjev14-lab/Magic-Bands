import type { OrderReceipt } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import type { useCheckout } from '../hooks/use-checkout';
import { CheckoutForm } from './checkout-form';
import { CheckoutSummary } from './checkout-summary';
type Props = { state: ReturnType<typeof useCheckout>; busy: boolean };
export function CheckoutContent(props: Props) {
  return props.state.result ? (
    <Outcome {...props} value={props.state.result} />
  ) : props.state.attempt ? (
    <Recovery {...props} />
  ) : (
    <Form {...props} />
  );
}
function Outcome({ state, busy, value }: Props & { value: OrderReceipt }) {
  const { t } = useTranslation('checkout');
  return (
    <>
      <p>
        {t('order')}: <strong>{value.id}</strong>
      </p>
      <p>{t(`status.${value.status}`)}</p>
      <CheckoutSummary value={value} />
      {value.status === 'pending' && (
        <button disabled={busy} onClick={() => state.cancel.mutate()}>
          {t('cancel')}
        </button>
      )}
      <button disabled={busy} onClick={state.reset}>
        {t('newOrder')}
      </button>
    </>
  );
}
function Recovery({ state, busy }: Props) {
  const { t } = useTranslation('checkout');
  return (
    <>
      <p role="status">{t('recover')}</p>
      <button
        disabled={busy || state.receipt.isFetching || state.storageError}
        onClick={() => state.place.mutate()}
      >
        {t('retryOrder')}
      </button>
      {state.place.error?.message === 'CHECKOUT_409' &&
        state.receipt.error?.message === 'CHECKOUT_404' && (
          <button onClick={state.reset}>{t('reviewAgain')}</button>
        )}
    </>
  );
}
function Form({ state, busy }: Props) {
  const { t } = useTranslation('checkout');
  return (
    <>
      <CheckoutForm
        fields={state.fields}
        change={state.change}
        cities={state.cities.data ?? []}
        offices={state.offices.data ?? []}
        disabled={!state.ready || busy}
      />
      {(state.cities.isError || state.offices.isError) && (
        <p role="alert">
          {t('shippingError')}{' '}
          <button
            onClick={() => {
              void state.cities.refetch();
              void state.offices.refetch();
            }}
          >
            {t('retry')}
          </button>
        </p>
      )}
      <button
        disabled={!state.ready || !state.valid || busy || state.storageError}
        onClick={state.review}
      >
        {t('review')}
      </button>
      {state.reviewed && (
        <>
          <CheckoutSummary value={state.reviewed} />
          <button disabled={busy || state.storageError} onClick={() => state.place.mutate()}>
            {t('place')}
          </button>
        </>
      )}
    </>
  );
}
