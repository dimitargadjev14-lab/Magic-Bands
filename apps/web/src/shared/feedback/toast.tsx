'use client';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

/** Action feedback only. Validation and blocking recovery remain beside their controls. */
export function Toast({ children, error = false }: { children: ReactNode; error?: boolean }) {
  const { t } = useTranslation('common');
  const [closed, setClosed] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (error || paused || closed) return;
    const timer = setTimeout(() => setClosed(true), 8000);
    return () => clearTimeout(timer);
  }, [error, paused, closed]);
  if (closed) return null;
  return createPortal(
    <div
      className={`toast ${error ? 'toast-error' : 'toast-success'}`}
      role={error ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span aria-hidden="true" className="toast-symbol">
        {error ? '!' : '✓'}
      </span>
      <div className="toast-message">{children}</div>
      <button
        type="button"
        className="toast-close"
        aria-label={t('dismiss')}
        onClick={() => setClosed(true)}
      >
        ×
      </button>
    </div>,
    document.getElementById('notifications') ?? document.body,
  );
}
