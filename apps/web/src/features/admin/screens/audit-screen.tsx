import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { useAdminData } from '../hooks/use-admin-data';
import { AdminFeedback } from '../components/admin-feedback';

export function AuditScreen() {
  const { t } = useTranslation('admin');
  const { locale } = useLanguage();
  const { audit } = useAdminData('audit');
  if (audit.isPending || audit.isError)
    return <AdminFeedback loading={audit.isPending} retry={() => void audit.refetch()} />;
  return (
    <>
      <p>{t('auditHelp')}</p>
      {audit.data.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <div className="admin-table-scroll">
          <table>
            <caption>{t('audit')}</caption>
            <thead>
              <tr>
                <th>{t('when')}</th>
                <th>{t('actor')}</th>
                <th>{t('target')}</th>
                <th>{t('change')}</th>
              </tr>
            </thead>
            <tbody>
              {audit.data.map((row) => (
                <tr key={row.id}>
                  <td>
                    <time dateTime={row.createdAt}>
                      {new Intl.DateTimeFormat(locale, {
                        dateStyle: 'short',
                        timeStyle: 'short',
                        timeZone: 'Europe/Sofia',
                      }).format(new Date(row.createdAt))}
                    </time>
                  </td>
                  <td>{row.actor}</td>
                  <td>{row.target}</td>
                  <td>
                    {t(`role_${row.previousRole}`)} → {t(`role_${row.nextRole}`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
