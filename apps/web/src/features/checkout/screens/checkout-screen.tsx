'use client';
import { Loading } from '../../../shared/feedback/loading';
import { Toast } from '../../../shared/feedback/toast';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useAuth } from '../../auth';
import { useCheckout } from '../hooks/use-checkout';
import { CheckoutContent } from '../components/checkout-content';
import { CheckoutSignIn } from '../components/checkout-sign-in';
export function CheckoutScreen() {
  const auth = useAuth();
  const [lastOwner, setLastOwner] = useState('guest');
  useEffect(() => {
    if (auth.profile) setLastOwner(auth.profile.id);
  }, [auth.profile]);
  const owner = auth.profile?.id ?? lastOwner;
  return (
    <main id="main-content" tabIndex={-1} className="container checkout-screen">
      {auth.ready && <CheckoutFlow key={owner} owner={owner} />}
    </main>
  );
}
export function CheckoutFlow({ owner }: { owner: string }) {
  const { t } = useTranslation('checkout');
  const auth = useAuth();
  const state = useCheckout(owner, auth.profile?.email);
  const busy = state.place.isPending || state.quote.isPending || state.cancel.isPending;
  return (
    <>
      <h1>{t(state.result ? 'confirmation' : 'title')}</h1>
      <a href="/cart">{t('back')}</a>
      <p>{t('reservation')}</p>
      {state.storageError && <p role="alert">{t('storageError')}</p>}
      {(state.quote.error?.message === 'CHECKOUT_401' ||
        state.place.error?.message === 'CHECKOUT_401') && <CheckoutSignIn />}
      <CheckoutContent state={state} busy={busy} />
      {busy && <Loading />}
      {(state.quote.isError || state.place.isError || state.cancel.isError) && (
        <Toast error>{t('error')}</Toast>
      )}
    </>
  );
}
