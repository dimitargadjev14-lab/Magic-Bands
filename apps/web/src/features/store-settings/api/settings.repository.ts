import type { createSettingsClient } from '../../../shared/api/settings-client';

export function createSettingsRepository(client: ReturnType<typeof createSettingsClient>) {
  return client;
}
