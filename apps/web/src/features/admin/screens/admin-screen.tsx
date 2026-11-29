'use client';
import { OrdersScreen } from '../../orders/index';
import { ProductsScreen } from '../../product-management/index';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/index';
import { SettingsScreen } from '../../store-settings/index';
import { AdminShell } from '../components/admin-shell';
import type { AdminSection } from '../components/admin-shell';
import { AdminFeedback } from '../components/admin-feedback';
import { OverviewScreen } from './overview-screen';
import { AccountsScreen } from './accounts-screen';
import { AuditScreen } from './audit-screen';

export function AdminScreen({ section }: { section: AdminSection }) {
  const { t } = useTranslation('admin');
  const auth = useAuth();
  if (auth.loading || auth.failed)
    return (
      <main className="container account" id="main-content">
        <AdminFeedback loading={auth.loading} retry={() => void auth.refresh()} />
      </main>
    );
  if (
    !auth.profile ||
    auth.profile.role === 'customer' ||
    (!['overview', 'products', 'orders'].includes(section) && auth.profile.role !== 'superadmin')
  )
    return (
      <main className="container account" id="main-content">
        <h1>{t('denied')}</h1>
        <p>{t('deniedHelp')}</p>
        <a href="/account">{t('account')}</a>
      </main>
    );
  return (
    <AdminShell section={section} role={auth.profile.role}>
      {section === 'overview' && <OverviewScreen />}
      {section === 'orders' && <OrdersScreen admin />}
      {section === 'products' && <ProductsScreen />}
      {section === 'accounts' && <AccountsScreen />}
      {section === 'audit' && <AuditScreen />}
      {section === 'settings' && <SettingsScreen />}
    </AdminShell>
  );
}
