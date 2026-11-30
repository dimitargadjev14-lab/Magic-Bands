import { Loading } from '../../../shared/feedback/loading';
import { Toast } from '../../../shared/feedback/toast';
import { useTranslation } from 'react-i18next';
import type { ProductInput } from '@magic/contracts';
import { mediaUrl } from '../../../shared/media/media-url';
import { useProductEditor, blankVariant } from '../hooks/use-product-editor';
import { BilingualFields } from './bilingual-fields';
import { VariantEditor } from './variant-editor';
export function ProductEditor({
  initial,
  pending,
  save,
  cancel,
}: {
  initial: ProductInput | null;
  pending: boolean;
  save: (value: ProductInput) => void;
  cancel: () => void;
}) {
  const { t } = useTranslation('products');
  const state = useProductEditor(initial, save);
  const { draft, patch } = state;
  return (
    <form
      className="product-editor"
      onSubmit={(e) => {
        e.preventDefault();
        state.submit();
      }}
    >
      <BilingualFields label="name" value={draft.names} change={(names) => patch({ names })} />
      <BilingualFields
        label="description"
        long
        value={draft.descriptions}
        change={(descriptions) => patch({ descriptions })}
      />
      <BilingualFields
        label="category"
        value={draft.category}
        change={(category) => patch({ category })}
      />
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={draft.active}
          onChange={(e) => patch({ active: e.target.checked })}
        />
        {t('published')}
      </label>
      <p>{t('draftHelp')}</p>
      <label className="checkbox-label">
        <input
          type="checkbox"
          checked={Boolean(draft.customizable)}
          onChange={(e) => patch({ customizable: e.target.checked })}
        />
        {t('customizable')}
      </label>
      <p>{t('customHelp')}</p>
      <div className="product-images">
        {draft.images.map((id, index) => (
          <figure key={id}>
            <img
              src={mediaUrl(id)}
              alt={t('photo', { index: index + 1 })}
              width={160}
              height={160}
            />
            <button
              type="button"
              onClick={() => patch({ images: draft.images.filter((item) => item !== id) })}
            >
              {t('removeImage')}
            </button>
          </figure>
        ))}
      </div>
      <label>
        {t('upload')}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={state.upload.isPending || draft.images.length >= 8}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) state.upload.mutate(file);
            e.target.value = '';
          }}
        />
      </label>
      {state.upload.isPending && <Loading />}
      {state.upload.isError && <Toast error>{t('uploadError')}</Toast>}
      {draft.variants.map((value, index) => (
        <VariantEditor
          key={index}
          value={value}
          index={index}
          canRemove={draft.variants.length > 1}
          change={(change) => state.variant(index, change)}
          remove={() => patch({ variants: draft.variants.filter((_, i) => i !== index) })}
        />
      ))}
      <button
        type="button"
        disabled={draft.variants.length >= 30}
        onClick={() => patch({ variants: [...draft.variants, blankVariant()] })}
      >
        {t('addVariant')}
      </button>
      {state.invalid && <p role="alert">{t('invalid')}</p>}
      <div className="editor-actions">
        <button type="submit" disabled={pending || state.upload.isPending}>
          {t('save')}
        </button>
        <button type="button" onClick={cancel}>
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}
