import type { ReactNode } from 'react';
import { Providers } from '../src/providers';
import { SiteShell } from '../src/shared/layout/site-shell';
import { requestLocale } from '../src/shared/i18n/request-locale';
import { localizedMetadata } from '../src/shared/i18n/site-metadata';
import './globals.css';

export async function generateMetadata() {
  return { ...localizedMetadata(await requestLocale()), referrer: 'no-referrer' as const };
}
export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await requestLocale();
  return (
    <html lang={locale}>
      <body>
        <div id="notifications" className="toast-stack" />
        <Providers initialLocale={locale}>
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}
