'use client';
import { useTranslation } from 'react-i18next';

export function PreviewScreen() {
  const { t } = useTranslation('common');
  return (
    <main className="container preview-main" id="main-content" tabIndex={-1}>
      <div className="preview-art" aria-hidden="true">
        <span>✳</span>
        <i />
        <i />
      </div>
      <p className="preview-eyebrow">{t('previewSoon')}</p>
      <h1>{t('previewTitle')}</h1>
      <p className="preview-description">{t('previewDescription')}</p>
      <a className="button preview-login" href="/account">
        {t('previewLogin')} <span aria-hidden="true">↗</span>
      </a>
      <p className="preview-note">{t('previewNote')}</p>
    </main>
  );
}
