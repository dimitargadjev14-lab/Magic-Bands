import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mediaUrl } from '../../../shared/media/media-url';
export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const { t } = useTranslation('products');
  const [selected, setSelected] = useState(0);
  const image = images[selected] ?? images[0];
  if (!image)
    return (
      <div className="product-art">
        <span className="image-label">{t('noPhoto')}</span>
      </div>
    );
  return (
    <div className="product-gallery">
      <img
        className="product-detail-photo"
        src={mediaUrl(image)}
        alt={name}
        width={800}
        height={800}
      />
      <div className="gallery-thumbnails" role="group" aria-label={t('photos')}>
        {images.map((id, index) => (
          <button
            key={id}
            aria-label={`${t('photos')} ${index + 1}`}
            aria-pressed={image === id}
            onClick={() => setSelected(index)}
          >
            <img src={mediaUrl(id)} alt="" width={68} height={68} />
          </button>
        ))}
      </div>
    </div>
  );
}
