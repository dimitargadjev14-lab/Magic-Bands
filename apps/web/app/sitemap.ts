import { catalogSitemap } from '../src/features/catalog/server';
export const dynamic = 'force-dynamic';
export default function sitemap() {
  return catalogSitemap();
}
