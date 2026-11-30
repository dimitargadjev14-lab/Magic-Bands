'use client';
import { Toast } from '../../../shared/feedback/toast';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import { useAuth } from '../hooks/use-auth';

export function AccountScreen({ children }: { children?: ReactNode }) {
  const { t } = useTranslation('auth');
  const auth = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'reset' | 'resend'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  function changeMode(next: typeof mode) {
    setMode(next);
    setPassword('');
    auth.clearResult();
  }
  return (
    <main className="container account" id="main-content" tabIndex={-1}>
      <h1>{t('title')}</h1>
      {auth.loading && <p role="status">{t('loading')}</p>}
      {auth.failed && <p role="alert">{t('sessionError')}</p>}
      {auth.profile ? (
        <>
          <>
            <p>{auth.profile.email}</p>
            <a href="/account/orders">{t('orders:title')}</a>
            <p>{t(`role_${auth.profile.role}`)}</p>
            {auth.profile.role !== 'customer' && <a href="/admin">{t('administration')}</a>}
          </>
          <Button disabled={auth.pending} onClick={() => auth.submit({ kind: 'logout' })}>
            {t('logout')}
          </Button>
        </>
      ) : (
        <>
          <h2>{t(mode)}</h2>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              auth.submit({ kind: mode, email, password });
              setPassword('');
            }}
          >
            <label>
              {t('email')}
              <input
                type="email"
                disabled={!auth.ready}
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            {(mode === 'login' || mode === 'register') && (
              <label>
                {t('password')}
                <input
                  type="password"
                  disabled={!auth.ready}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={12}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
            )}
            <Button type="submit" disabled={!auth.ready || auth.pending}>
              {t(mode)}
            </Button>
          </form>
          <nav aria-label={t('options')}>
            <Button onClick={() => changeMode('login')}>{t('login')}</Button>
            <Button onClick={() => changeMode('register')}>{t('register')}</Button>
            <Button onClick={() => changeMode('reset')}>{t('reset')}</Button>
            <Button onClick={() => changeMode('resend')}>{t('resend')}</Button>
          </nav>
        </>
      )}
      {auth.error && <Toast error>{t('error')}</Toast>}
      {children}
      {(auth.result === 'register' || auth.result === 'reset' || auth.result === 'resend') && (
        <Toast>{t(auth.result === 'reset' ? 'resetSent' : 'verification')}</Toast>
      )}
    </main>
  );
}
