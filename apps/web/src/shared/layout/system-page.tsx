'use client';
import { useTranslation } from 'react-i18next';
export function SystemPage({ kind, reset }: { kind: 'missing' | 'error'; reset?: () => void }) {
  const { t } = useTranslation('common');
  return (
    <main id="main-content" className="container product-detail">
      <h1>{t(kind === 'missing' ? 'pageMissing' : 'unexpectedError')}</h1>
      <p>{t(kind === 'missing' ? 'pageMissingHelp' : 'unexpectedErrorHelp')}</p>
      {reset && (
        <button type="button" onClick={reset}>
          {t('retry')}
        </button>
      )}
      <p>
        <a className="action-link" href="/">
          {t('backToStore')}
        </a>
      </p>
    </main>
  );
}
