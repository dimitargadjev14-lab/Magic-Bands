import { createServerClient } from '../../shared/api/server-client';
import { siteUrl } from '../../shared/i18n/site-metadata';
import { createCatalogRepository } from './api/catalog.repository';
export async function catalogSitemap() {
  const products = await createCatalogRepository(createServerClient()).list();
  return [
    { url: new URL('/', siteUrl()).href },
    ...products.map((product) => ({ url: new URL('/products/' + product.id, siteUrl()).href })),
  ];
}
