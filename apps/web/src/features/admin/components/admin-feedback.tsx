import { Loading } from '../../../shared/feedback/loading';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';

export function AdminFeedback({ loading, retry }: { loading: boolean; retry: () => void }) {
  const { t } = useTranslation('admin');
  if (loading) return <Loading />;
  return (
    <div role="alert">
      <p>{t('loadError')}</p>
      <Button onClick={retry}>{t('retry')}</Button>
    </div>
  );
}
