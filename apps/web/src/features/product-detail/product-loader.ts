import { managedProductSchema } from '@magic/contracts';
import { createProductClient } from '../../shared/api/product-client';
import { serverFetch } from '../../shared/api/server-client';
import { serverOrigin } from '../../shared/api/server-origin';
import { AdminRequestError } from '../../shared/api/admin-client';
import { createProductRepository } from './api/product.repository';
export async function loadProduct(id: string) {
  if (!managedProductSchema.shape.id.safeParse(id).success) return null;
  try {
    return await createProductRepository(createProductClient(serverOrigin(), serverFetch)).detail(
      id,
    );
  } catch (error) {
    if (error instanceof AdminRequestError && error.status === 404) return null;
    throw error;
  }
}
