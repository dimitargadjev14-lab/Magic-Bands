import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';

export function AdminFeedback({ loading, retry }: { loading: boolean; retry: () => void }) {
  const { t } = useTranslation('admin');
  if (loading) return <p role="status">{t('loading')}</p>;
  return (
    <div role="alert">
      <p>{t('loadError')}</p>
      <Button onClick={retry}>{t('retry')}</Button>
    </div>
  );
}
