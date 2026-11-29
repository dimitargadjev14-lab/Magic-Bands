'use client';
import { Toast } from '../../../shared/feedback/toast';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import { useStoreSettings } from '../hooks/use-store-settings';
import { SettingsEditor } from './settings-editor';

export function SettingsScreen() {
  const { t } = useTranslation('admin');
  const { query, save } = useStoreSettings();
  if (query.isPending) return <p role="status">{t('loading')}</p>;
  if (query.isError)
    return (
      <div role="alert">
        <p>{t('loadError')}</p>
        <Button onClick={() => void query.refetch()}>{t('retry')}</Button>
      </div>
    );
  return (
    <>
      <SettingsEditor initial={query.data} pending={save.isPending} save={save.mutate} />
      {save.isError && <Toast error>{t('saveError')}</Toast>}
      {save.isSuccess && <Toast>{t('saved')}</Toast>}
    </>
  );
}
