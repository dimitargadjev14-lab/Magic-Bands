'use client';
import { PasswordField } from '../../../shared/forms/password-field';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import { useAuth } from '../hooks/use-auth';

export function ActionScreen({ mode, token }: { mode: 'verify' | 'reset'; token: string }) {
  const { t } = useTranslation('auth');
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const finished = auth.result === 'verify' || auth.result === 'newPassword';
  return (
    <main className="container account" id="main-content" tabIndex={-1}>
      <h1>{t(mode === 'verify' ? 'confirmEmail' : 'newPassword')}</h1>
      {finished ? (
        <>
          <p role="status">{t('completed')}</p>
          <a href="/account">{t('login')}</a>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            auth.submit(
              mode === 'verify'
                ? { kind: 'verify', token }
                : { kind: 'newPassword', token, password },
            );
            setPassword('');
          }}
        >
          {mode === 'reset' && (
            <label>
              {t('password')}
              <PasswordField
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
          )}
          <Button type="submit" disabled={auth.pending}>
            {t('confirm')}
          </Button>
        </form>
      )}
      {auth.error && <p role="alert">{t('invalidLink')}</p>}
    </main>
  );
}
