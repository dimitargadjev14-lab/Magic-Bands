'use client';
import { cartItemKey } from '@magic/contracts';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../shared/i18n/use-language';
import { useCart } from '../hooks/use-cart';
import { CartLine } from '../components/cart-line';
export function CartScreen() {
  const { t } = useTranslation('cart');
  const { locale } = useLanguage();
  const state = useCart();
  const { t: common } = useTranslation('common');
  return (
    <main id="main-content" tabIndex={-1} className="container cart-screen">
      <h1>{t('title')}</h1>
      <a href="/#catalog">{t('back')}</a>
      {state.storageError && <p role="alert">{t('storageError')}</p>}
      {!state.ready ? (
        <p role="status">{t('loading')}</p>
      ) : state.items.length === 0 ? (
        <p>{t('empty')}</p>
      ) : (
        <div className="commerce-layout">
          <section className="cart-items">
            {state.quote.isPending && <p role="status">{t('loading')}</p>}
            {state.quote.isError && <p role="alert">{t('error')}</p>}
            <button disabled={state.quote.isFetching} onClick={() => void state.quote.refetch()}>
              {t('retry')}
            </button>
            {state.items.map((item) => {
              const key = cartItemKey(item);
              const line = state.quote.data?.lines.find((row) => row.key === key);
              return line ? (
                <CartLine
                  key={key}
                  line={line}
                  observed={item.observedUnitCents}
                  quantity={(value) => state.quantity(key, value)}
                  remove={() => state.remove(key)}
                />
              ) : (
                <article key={key}>
                  <p>{item.sku}</p>
                  <button onClick={() => state.remove(key)}>{t('remove')}</button>
                </article>
              );
            })}
          </section>
          <aside className="order-summary">
            <h2>{common('summary')}</h2>
            {state.quote.isSuccess && !state.quote.isFetching && (
              <p className="product-price">
                {t('subtotal')}:{' '}
                {new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(
                  state.quote.data.subtotalCents / 100,
                )}
              </p>
            )}
            {state.quote.data?.valid && (
              <a className="action-link" href="/checkout">
                {t('checkout')}
              </a>
            )}
            <p>{common('shippingAtCheckout')}</p>
            <p className="payment-note">{common('secureOrder')}</p>
            <p>{t('notReserved')}</p>
          </aside>
        </div>
      )}
    </main>
  );
}
