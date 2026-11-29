import { useTranslation } from 'react-i18next';
import type { ProductVariant } from '@magic/contracts';
import { BilingualFields } from './bilingual-fields';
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
          type="number"
          min="0.01"
          max="100000"
          step="0.01"
          required={value.fulfillment !== 'unspecified'}
          value={value.priceCents === null ? '' : value.priceCents / 100}
          onChange={(e) =>
            change({
              priceCents: e.target.value === '' ? null : Math.round(Number(e.target.value) * 100),
            })
          }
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
