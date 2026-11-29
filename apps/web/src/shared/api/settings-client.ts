import { storeSettingsSchema } from '@magic/contracts';
import type { StoreSettings } from '@magic/contracts';
import { AdminRequestError } from './admin-client';

export function createSettingsClient() {
  async function request(path: string, settings?: StoreSettings, signal?: AbortSignal) {
    const response = await globalThis.fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100'}${path}`,
      {
        method: settings ? 'PATCH' : 'GET',
        credentials: 'include',
        signal,
        headers: { 'Content-Type': 'application/json' },
        body: settings ? JSON.stringify(settings) : undefined,
      },
    );
    if (!response.ok) throw new AdminRequestError(response.status);
    return storeSettingsSchema.parse(await response.json());
  }
  return {
    read: (signal?: AbortSignal) => request('/store-settings', undefined, signal),
    save: (settings: StoreSettings) => request('/admin/settings', settings),
  };
}
