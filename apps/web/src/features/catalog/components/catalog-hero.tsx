import { mediaUrl } from '../../../shared/media/media-url';
import { useTranslation } from 'react-i18next';

export function CatalogHero({ image }: { image?: string | null }) {
  const { t } = useTranslation('catalog');
  return (
    <>
      <section className={`hero ${image ? 'hero-with-photo' : ''}`} aria-labelledby="hero-title">
        <div
          className="hero-art"
          style={{ backgroundImage: `url(${image ? mediaUrl(image) : '/artwork/hero.svg'})` }}
          aria-hidden="true"
        />
        <div className="container hero-content">
          <p className="eyebrow">{t('eyebrow')}</p>
          <h1 id="hero-title">{t('title')}</h1>
          <p className="hero-description">{t('description')}</p>
          <a className="action-link" href="#catalog">
            {t('explore')}
          </a>
        </div>
      </section>
      <div className="craft-strip">
        <div className="container">
          <p>{t('handmade')}</p>
          <p>{t('craftColor')}</p>
          <p>{t('craftCare')}</p>
        </div>
      </div>
    </>
  );
}
