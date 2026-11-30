import { useState } from 'react';
import { checkoutErrors } from '../store/checkout-validation';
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
    <section className="checkout-outcome">
      <p className="order-confirmation-number">
        {t('order')}: <strong>{value.publicNumber}</strong>
      </p>
      <p>{t(`status.${value.status}`)}</p>
      <CheckoutSummary value={value} />
      <div className="checkout-outcome-actions">
        <a href="/account">{t('saveToAccount')}</a>
        {value.status === 'pending' && (
          <button
            disabled={busy}
            className="button-secondary"
            onClick={() => {
              if (window.confirm(t('cancelConfirm'))) state.cancel.mutate();
            }}
          >
            {t('cancel')}
          </button>
        )}
        <a className="button" href="/#catalog" onClick={state.reset}>
          {t('newOrder')}
        </a>
      </div>
    </section>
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
  const [submitted, setSubmitted] = useState(false);
  const errors = checkoutErrors(state.input);
  return (
    <div className="checkout-layout">
      <section className="checkout-details">
        <CheckoutForm
          errors={errors}
          submitted={submitted}
          officesLoading={state.offices.isFetching}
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
          disabled={!state.ready || busy || state.storageError}
          onClick={(event) => {
            const section = event.currentTarget.closest('section');
            setSubmitted(true);
            if (state.valid) state.review();
            else
              requestAnimationFrame(() =>
                (section?.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus(),
              );
          }}
        >
          {t('review')}
        </button>
      </section>
      {!state.reviewed && (
        <aside className="order-summary">
          <h2>{t('summary')}</h2>
          <p>{t('common:shippingAtCheckout')}</p>
          <p className="payment-note">{t('cod')}</p>
        </aside>
      )}
      {state.reviewed && (
        <aside className="checkout-review">
          <CheckoutSummary value={state.reviewed} />
          <button disabled={busy || state.storageError} onClick={() => state.place.mutate()}>
            {t('place')}
          </button>
        </aside>
      )}
    </div>
  );
}
