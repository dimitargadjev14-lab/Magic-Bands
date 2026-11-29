'use client';
import { Toast } from '../../../shared/feedback/toast';
import { colorSchema } from '@magic/contracts';
import type { ManagedProduct } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { useCustomizer } from '../hooks/use-customizer';
export function AddToCart({ product, sku }: { product: ManagedProduct; sku: string }) {
  const { t } = useTranslation('cart');
  const { locale } = useLanguage();
  const state = useCustomizer(product, sku);
  return (
    <section className="customizer" aria-label={t('configure')}>
      {product.customizable && (
        <>
          <h2>{t('configure')}</h2>
          <fieldset>
            <legend>{t('size')}</legend>
            {([20, 40] as const).map((loops) => (
              <button
                type="button"
                key={loops}
                aria-pressed={state.loops === loops}
                onClick={() => state.setLoops(loops)}
              >
                {t('bands', { count: loops })}
              </button>
            ))}
          </fieldset>
          <fieldset>
            <legend>{t('colors')}</legend>
            {colorSchema.options.map((color) => (
              <button
                type="button"
                key={color}
                aria-pressed={state.colors.includes(color)}
                onClick={() => state.toggleColor(color)}
              >
                {t(color)}
              </button>
            ))}
          </fieldset>
          <p>{t('pricing')}</p>
          {state.line && (
            <p>
              {new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(
                state.line.unitCents / 100,
              )}
            </p>
          )}
        </>
      )}
      {state.quote.isError && (
        <p role="alert">
          {t('error')} <button onClick={() => void state.quote.refetch()}>{t('retry')}</button>
        </p>
      )}
      {state.line?.issue && <p role="alert">{t(state.line.issue)}</p>}
      <button type="button" disabled={!state.canAdd} onClick={state.add}>
        {t('add')}
      </button>
      {state.added && (
        <Toast key={state.addedCount}>
          {t('added')} <a href="/cart">{t('title')}</a>
        </Toast>
      )}
    </section>
  );
}
