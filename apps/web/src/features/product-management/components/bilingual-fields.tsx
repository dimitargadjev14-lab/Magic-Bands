import { useTranslation } from 'react-i18next';
export function BilingualFields({
  label,
  value,
  change,
  long = false,
}: {
  label: string;
  value: { bg: string; en: string };
  change: (value: { bg: string; en: string }) => void;
  long?: boolean;
}) {
  const { t } = useTranslation('products');
  return (
    <div className="bilingual-fields">
      {(['bg', 'en'] as const).map((locale) => (
        <label key={locale}>
          {t(label)} ({locale.toUpperCase()})
          {long ? (
            <textarea
              maxLength={5000}
              value={value[locale]}
              onChange={(e) => change({ ...value, [locale]: e.target.value })}
            />
          ) : (
            <input
              required
              maxLength={160}
              value={value[locale]}
              onChange={(e) => change({ ...value, [locale]: e.target.value })}
            />
          )}
        </label>
      ))}
    </div>
  );
}
