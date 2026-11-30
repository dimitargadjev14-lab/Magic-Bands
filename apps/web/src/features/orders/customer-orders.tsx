'use client';
import { Loading } from '../../shared/feedback/loading';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/index';
import { OrdersScreen } from './orders-screen';
export function CustomerOrders() {
  const { t } = useTranslation('orders');
  const auth = useAuth();
  return (
    <main id="main-content" className="container account">
      <h1>{t('title')}</h1>
      {auth.loading ? (
        <Loading />
      ) : auth.failed ? (
        <p role="alert">
          {t('common:loadError')}{' '}
          <button onClick={() => void auth.refresh()}>{t('common:retry')}</button>
        </p>
      ) : auth.profile ? (
        <OrdersScreen />
      ) : (
        <a href="/account">{t('login')}</a>
      )}
    </main>
  );
}
