'use client';
import { Loading } from '../../../shared/feedback/loading';
import { Toast } from '../../../shared/feedback/toast';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import { useAuth } from '../hooks/use-auth';
import { PasswordField } from '../../../shared/forms/password-field';
import { AccountProfile } from '../components/account-profile';

export function AccountScreen({
  children,
  preview = false,
}: {
  children?: ReactNode;
  preview?: boolean;
}) {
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
      <AccountHeading preview={preview} />
      {auth.loading && <Loading />}
      {auth.failed && <p role="alert">{t('sessionError')}</p>}
      {auth.profile ? (
        <AccountProfile
          profile={auth.profile}
          pending={auth.pending}
          onLogout={() => auth.submit({ kind: 'logout' })}
        />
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
                <PasswordField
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
            <Button
              type="submit"
              disabled={!auth.ready || auth.pending}
              aria-busy={auth.pending}
              aria-label={t(mode)}
            >
              {auth.pending && <Loading />}
              {t(mode)}
            </Button>
          </form>
          <AccountOptions preview={preview} mode={mode} changeMode={changeMode} />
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

function AccountHeading({ preview }: { preview: boolean }) {
  const { t } = useTranslation('auth');
  return (
    <>
      <h1>{t(preview ? 'previewTitle' : 'title')}</h1>
      {preview && <p className="account-intro">{t('previewDescription')}</p>}
    </>
  );
}
function AccountOptions({
  preview,
  mode,
  changeMode,
}: {
  preview: boolean;
  mode: 'login' | 'register' | 'reset' | 'resend';
  changeMode: (mode: 'login' | 'register' | 'reset' | 'resend') => void;
}) {
  const { t } = useTranslation('auth');
  return (
    <nav aria-label={t('options')}>
      {mode !== 'login' && <Button onClick={() => changeMode('login')}>{t('login')}</Button>}
      {!preview && <Button onClick={() => changeMode('register')}>{t('register')}</Button>}
      <Button onClick={() => changeMode('reset')}>{t('reset')}</Button>
      {!preview && <Button onClick={() => changeMode('resend')}>{t('resend')}</Button>}
    </nav>
  );
}
