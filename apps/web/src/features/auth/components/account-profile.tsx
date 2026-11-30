import type { Profile } from '@magic/contracts';
import { Button } from '@magic/ui';
import { useTranslation } from 'react-i18next';

export function AccountProfile({
  profile,
  pending,
  onLogout,
}: {
  profile: Profile;
  pending: boolean;
  onLogout: () => void;
}) {
  const { t } = useTranslation('auth');
  return (
    <>
      <p className="account-intro">{t('accountIntro')}</p>
      <div className="account-identity">
        <div className="account-email">
          <span>{t('signedInAs')}</span>
          <p>{profile.email}</p>
        </div>
        <span className="account-role">{t(`role_${profile.role}`)}</span>
      </div>
      <nav className="account-actions" aria-label={t('options')}>
        <a className="account-action" href="/account/orders" aria-label={t('orders:title')}>
          <span className="account-action-title">{t('orders:title')}</span>
          <span className="account-action-description">{t('ordersDescription')}</span>
        </a>
        {profile.role !== 'customer' && (
          <a className="account-action" href="/admin" aria-label={t('administration')}>
            <span className="account-action-title">{t('administration')}</span>
            <span className="account-action-description">{t('adminDescription')}</span>
          </a>
        )}
      </nav>
      <div className="account-footer">
        <a href="/#catalog">{t('backToShop')}</a>
        <Button className="button-secondary" disabled={pending} onClick={onLogout}>
          {t('logout')}
        </Button>
      </div>
    </>
  );
}
