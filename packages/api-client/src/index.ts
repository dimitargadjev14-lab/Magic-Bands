import { catalogSchema } from '@magic/contracts';

export function createApiClient(baseUrl: string, transport: typeof fetch) {
  return {
    async listProducts(signal?: AbortSignal) {
      const response = await transport(`${baseUrl}/products`, { signal });
      if (!response.ok) throw new Error('Каталогът не може да бъде зареден.');
      return catalogSchema.parse(await response.json());
    },
  };
}
export type ApiClient = ReturnType<typeof createApiClient>;
