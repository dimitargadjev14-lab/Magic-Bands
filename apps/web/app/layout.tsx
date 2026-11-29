import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '../src/providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Magic Bands — ръчно изработени гривни',
  description: 'Цветни гривни от ластици, създадени с грижа.',
};
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bg">
      <body>
        <header>
          <a href="/">Magic bands</a>
          <span>Ръчно изработено. За теб.</span>
        </header>
        <Providers>{children}</Providers>
        <footer>Magic Bands · Създадени с грижа</footer>
      </body>
    </html>
  );
}
