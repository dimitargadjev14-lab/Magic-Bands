'use client';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth';
export function CheckoutSignIn() {
  const { t } = useTranslation('checkout');
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <section aria-label={t('signInAgain')}>
      <p role="alert">{t('sessionExpired')}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          auth.submit({ kind: 'login', email, password });
          setPassword('');
        }}
      >
        <label>
          {t('auth:email')}
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          {t('auth:password')}
          <input
            type="password"
            autoComplete="current-password"
            required
            minLength={12}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button disabled={auth.pending}>{t('signInAgain')}</button>
      </form>
      {auth.error && <p role="alert">{t('auth:error')}</p>}
      {auth.result === 'login' && <p role="status">{t('sessionRestored')}</p>}
    </section>
  );
}
