import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@magic/ui';
import { roleSchema } from '@magic/contracts';
import type { AccountSummary, Role } from '@magic/contracts';

export function RoleEditor({
  account,
  pending,
  change,
}: {
  account: AccountSummary;
  pending: boolean;
  change: (input: { id: string; role: Role }) => void;
}) {
  const { t } = useTranslation('admin');
  const [role, setRole] = useState(account.role);
  const inactive = account.disabled || !account.verified;
  return (
    <form
      className="role-editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (
          window.confirm(
            t('confirmRole', {
              email: account.email,
              from: t(`role_${account.role}`),
              to: t(`role_${role}`),
            }),
          )
        )
          change({ id: account.id, role });
      }}
    >
      <label className="sr-only" htmlFor={`role-${account.id}`}>
        {t('roleFor', { email: account.email })}
      </label>
      <select
        id={`role-${account.id}`}
        value={role}
        onChange={(event) => setRole(roleSchema.parse(event.target.value))}
      >
        {roleSchema.options.map((value) => (
          <option key={value} value={value}>
            {t(`role_${value}`)}
          </option>
        ))}
      </select>
      <Button
        type="submit"
        disabled={pending || role === account.role || (inactive && role !== 'customer')}
      >
        {t('apply')}
      </Button>
    </form>
  );
}
