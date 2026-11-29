import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Role } from '@magic/contracts';

export type AdminSection = 'orders' | 'products' | 'overview' | 'accounts' | 'audit' | 'settings';
export function AdminShell({
  section,
  role,
  children,
}: {
  section: AdminSection;
  role: Role;
  children: ReactNode;
}) {
  const { t } = useTranslation('admin');
  const sections: AdminSection[] =
    role === 'superadmin'
      ? ['overview', 'orders', 'products', 'accounts', 'audit', 'settings']
      : ['overview', 'orders', 'products'];
  return (
    <main id="main-content" tabIndex={-1} className="container admin-shell">
      <aside>
        <p className="eyebrow">{t('title')}</p>
        <nav aria-label={t('navigation')}>
          {sections.map((item) => (
            <a
              key={item}
              href={item === 'overview' ? '/admin' : `/admin/${item}`}
              aria-current={section === item ? 'page' : undefined}
            >
              {t(item)}
            </a>
          ))}
          <a href="/account">{t('account')}</a>
          <a href="/">{t('store')}</a>
        </nav>
      </aside>
      <section className="admin-content" aria-labelledby="admin-title">
        <h1 id="admin-title">{t(section)}</h1>
        {children}
      </section>
    </main>
  );
}
