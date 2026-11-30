'use client';
import { useTranslation } from 'react-i18next';
import { useGuestClaim } from '../hooks/use-guest-claim';
import { Toast } from '../../../shared/feedback/toast';
export function GuestOrderClaim() {
  const { t } = useTranslation('checkout');
  const { key, profile, claim } = useGuestClaim();
  if (!profile || !key) return null;
  return (
    <section aria-label={t('claim')}>
      <p>{t('claimExplanation')}</p>
      <button disabled={claim.isPending || claim.isSuccess} onClick={() => claim.mutate(key)}>
        {t('claim')}
      </button>
      {claim.isSuccess && <Toast>{t('claimed')}</Toast>}
      {claim.isError && <Toast error>{t('claimFailed')}</Toast>}
    </section>
  );
}
