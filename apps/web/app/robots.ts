import type { MetadataRoute } from 'next';
import { siteUrl } from '../src/shared/i18n/site-metadata';
export const dynamic = 'force-dynamic';
export default function robots(): MetadataRoute.Robots {
  if (process.env.APP_ENV !== 'production') return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/media/'],
      disallow: ['/api/', '/admin', '/account', '/cart', '/checkout'],
    },
    sitemap: new URL('/sitemap.xml', siteUrl()).href,
  };
}
