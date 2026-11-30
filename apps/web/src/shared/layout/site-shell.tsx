'use client';
import { useRef } from 'react';
import { Menu, X } from 'lucide-react';
import { ContactLink } from '../../features/store-settings';
import type { ReactNode } from 'react';
import { useLanguage } from '../i18n/use-language';
import { LanguageSwitcher } from '../i18n/language-switcher';

export function SiteShell({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const menu = useRef<HTMLDialogElement>(null);
  return (
    <>
      <a className="skip-link" href="#main-content">
        {t('skip')}
      </a>
      <header className="site-header">
        <p className="announcement">{t('tagline')}</p>
        <div className="container header-content">
          <button
            type="button"
            className="mobile-menu-toggle"
            aria-label={t('navigation')}
            onClick={() => menu.current?.showModal()}
          >
            <Menu aria-hidden="true" />
          </button>
          <a className="brand" href="/" aria-label="Magic bands">
            <span className="brand-mark" aria-hidden="true">
              ✳
            </span>
            Magic bands
          </a>
          <nav className="site-nav" aria-label={t('navigation')}>
            <a href="/#catalog">{t('collection')}</a>
            <a href="/#story">{t('story')}</a>
            <a href="/cart">{t('cart')}</a>
            <a href="/account">{t('account')}</a>
          </nav>
          <LanguageSwitcher />
        </div>
      </header>
      <dialog ref={menu} className="mobile-menu" aria-label={t('navigation')}>
        <div className="mobile-menu-heading">
          <strong>Magic bands</strong>
          <button type="button" aria-label={t('closeMenu')} onClick={() => menu.current?.close()}>
            <X aria-hidden="true" />
          </button>
        </div>
        <nav aria-label={t('navigation')}>
          <a href="/#catalog" onClick={() => menu.current?.close()}>
            {t('collection')}
          </a>
          <a href="/#story" onClick={() => menu.current?.close()}>
            {t('story')}
          </a>
          <a href="/cart">{t('cart')}</a>
          <a href="/account">{t('account')}</a>
        </nav>
      </dialog>
      {children}
      <footer className="container site-footer">
        <span className="brand">Magic bands</span>
        <p>{t('footer')}</p>
        <ContactLink />
        <a href="/#catalog">{t('collection')}</a>
      </footer>
    </>
  );
}
