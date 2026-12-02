import type { ReactNode } from 'react';
import { Providers } from '../src/providers';
import { SiteShell } from '../src/shared/layout/site-shell';
import { requestLocale } from '../src/shared/i18n/request-locale';
import { localizedMetadata } from '../src/shared/i18n/site-metadata';
import './globals.css';
import { headers } from 'next/headers';
import { PreviewShell } from '../src/shared/layout/preview-shell';

export async function generateMetadata() {
  return { ...localizedMetadata(await requestLocale()), referrer: 'no-referrer' as const };
}
export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await requestLocale();
  const Shell = (await headers()).get('x-magic-preview') === '1' ? PreviewShell : SiteShell;
  return (
    <html lang={locale}>
      <body>
        <div id="notifications" className="toast-stack" />
        <Providers initialLocale={locale}>
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
