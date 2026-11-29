'use client';
import { Toast } from '../../../shared/feedback/toast';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth';
import { useCheckout } from '../hooks/use-checkout';
import { CheckoutContent } from '../components/checkout-content';
export function CheckoutScreen() {
  const auth = useAuth();
  return (
    <main id="main-content" tabIndex={-1} className="container checkout-screen">
      {auth.ready && (
        <CheckoutFlow key={auth.profile?.id ?? 'guest'} owner={auth.profile?.id ?? 'guest'} />
      )}
    </main>
  );
}
export function CheckoutFlow({ owner }: { owner: string }) {
  const { t } = useTranslation('checkout');
  const state = useCheckout(owner);
  const busy = state.place.isPending || state.quote.isPending || state.cancel.isPending;
  return (
    <>
      <h1>{t(state.result ? 'confirmation' : 'title')}</h1>
      <a href="/cart">{t('back')}</a>
      <p>{t('reservation')}</p>
      {state.storageError && <p role="alert">{t('storageError')}</p>}
      <CheckoutContent state={state} busy={busy} />
      {busy && <p role="status">{t('working')}</p>}
      {(state.quote.isError || state.place.isError || state.cancel.isError) && (
        <Toast error>{t('error')}</Toast>
      )}
    </>
  );
}
