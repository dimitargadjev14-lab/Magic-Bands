import { createBrowserClient } from '../../shared/api/browser-client';
import { siteUrl } from '../../shared/i18n/site-metadata';
import { createCatalogRepository } from './api/catalog.repository';
export async function catalogSitemap() {
  const products = await createCatalogRepository(createBrowserClient()).list();
  return [
    { url: new URL('/', siteUrl()).href },
    ...products.map((product) => ({ url: new URL('/products/' + product.id, siteUrl()).href })),
  ];
}
