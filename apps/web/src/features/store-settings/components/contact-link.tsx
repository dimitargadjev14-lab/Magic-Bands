'use client';
import { useTranslation } from 'react-i18next';
import { useStoreSettings } from '../hooks/use-store-settings';

export function ContactLink() {
  const { t } = useTranslation('common');
  const { query } = useStoreSettings();
  if (query.isError || !query.data?.contactEmail) return null;
  return (
    <a href={`mailto:${query.data.contactEmail}`}>
      {t('contact')}: {query.data.contactEmail}
    </a>
  );
}
