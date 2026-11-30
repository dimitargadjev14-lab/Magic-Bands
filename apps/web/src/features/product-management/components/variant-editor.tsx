import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ProductVariant } from '@magic/contracts';
import { BilingualFields } from './bilingual-fields';
export function parsePrice(text: string) {
  const normalized = text.replace(',', '.');
  return /^[0-9]+(?:\.[0-9]{0,2})?$/.test(normalized) ? Math.round(Number(normalized) * 100) : null;
}
export function VariantEditor({
  value,
  index,
  change,
  remove,
  canRemove,
}: {
  value: ProductVariant;
  index: number;
  change: (value: Partial<ProductVariant>) => void;
  remove: () => void;
  canRemove: boolean;
}) {
  const { t } = useTranslation('products');
  const [price, setPrice] = useState(
    value.priceCents === null ? '' : String(value.priceCents / 100),
  );
  useEffect(() => {
    if (parsePrice(price) !== value.priceCents)
      setPrice(value.priceCents === null ? '' : String(value.priceCents / 100));
  }, [value.priceCents]);
  return (
    <fieldset className="variant-editor">
      <legend>
        {t('variant')} {index + 1}
      </legend>
      <label>
        SKU
        <input
          required
          maxLength={64}
          pattern="[A-Za-z0-9_-]+"
          value={value.sku}
          onChange={(e) => change({ sku: e.target.value })}
        />
      </label>
      <BilingualFields
        label="variantName"
        value={value.names}
        change={(names) => change({ names })}
      />
      <label>
        {t('price')}
        <input
          type="text"
          inputMode="decimal"
          pattern="[0-9]+([.,][0-9]{1,2})?"
          required={value.fulfillment !== 'unspecified'}
          value={price}
          onChange={(e) => {
            const next = e.target.value;
            setPrice(next);
            change({ priceCents: parsePrice(next) });
          }}
        />
      </label>
      <label>
        {t('fulfillment')}
        <select
          value={value.fulfillment}
          onChange={(e) => {
            const fulfillment = e.target.value as ProductVariant['fulfillment'];
            change({ fulfillment, stock: fulfillment === 'stock' ? 0 : null });
          }}
        >
          {(['stock', 'made_to_order', 'unspecified'] as const).map((mode) => (
            <option key={mode} value={mode}>
              {t(mode)}
            </option>
          ))}
        </select>
      </label>
      {value.fulfillment === 'stock' && (
        <label>
          {t('quantity')}
          <input
            type="number"
            min="0"
            max="100000"
            step="1"
            required
            value={value.stock ?? 0}
            onChange={(e) => change({ stock: Number(e.target.value) })}
          />
        </label>
      )}
      <button type="button" disabled={!canRemove} onClick={remove}>
        {t('removeVariant')}
      </button>
    </fieldset>
  );
}
