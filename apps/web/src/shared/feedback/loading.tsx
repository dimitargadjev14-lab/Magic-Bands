import { useTranslation } from 'react-i18next';
export function Loading() {
  const { t } = useTranslation('common');
  return (
    <span role="status" className="loading-indicator">
      <span className="spinner" aria-hidden="true" />
      <span className="sr-only">{t('loading')}</span>
    </span>
  );
}
