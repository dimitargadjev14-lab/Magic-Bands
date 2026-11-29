import { useTranslation } from 'react-i18next';
import { useAdminData } from '../hooks/use-admin-data';
import { AdminFeedback } from '../components/admin-feedback';

export function OverviewScreen() {
  const { t } = useTranslation('admin');
  const { overview } = useAdminData('overview');
  if (overview.isPending || overview.isError)
    return <AdminFeedback loading={overview.isPending} retry={() => void overview.refetch()} />;
  return (
    <>
      <dl className="admin-stats">
        <div>
          <dt>{t('totalProducts')}</dt>
          <dd>{overview.data.products}</dd>
        </div>
        <div>
          <dt>{t('activeProducts')}</dt>
          <dd>{overview.data.activeProducts}</dd>
        </div>
      </dl>
      <a href="/#catalog">{t('viewCollection')}</a>
    </>
  );
}
