import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import type { StoreSettings } from '@magic/contracts';

export function SettingsEditor({
  initial,
  pending,
  save,
}: {
  initial: StoreSettings;
  pending: boolean;
  save: (settings: StoreSettings) => void;
}) {
  const { t } = useTranslation('admin');
  const [email, setEmail] = useState(initial.contactEmail ?? '');
  return (
    <form
      className="admin-form"
      onSubmit={(event) => {
        event.preventDefault();
        save({ contactEmail: email.trim() || null });
      }}
    >
      <label>
        {t('contactEmail')}
        <input
          type="email"
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby="contact-help"
        />
      </label>
      <p id="contact-help">{t('contactHelp')}</p>
      <Button type="submit" disabled={pending}>
        {t('save')}
      </Button>
    </form>
  );
}
