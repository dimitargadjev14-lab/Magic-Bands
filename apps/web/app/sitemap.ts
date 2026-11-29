import type { MetadataRoute } from 'next';
import { siteUrl } from '../src/shared/i18n/site-metadata';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: new URL('/', siteUrl()).href }];
}
