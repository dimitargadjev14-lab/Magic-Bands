import { createHash } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
let namespace = '';
export let scenarioStartedAt = 0;
let sequence = 0;
export function scenarioId() {
  const hex = createHash('sha256').update(`${namespace}:${++sequence}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
export const test = base.extend<{ isolatedDatabase: undefined }>({
  isolatedDatabase: [
    async ({ request }, use, info) => {
      namespace = `${info.project.name}:${info.title}`;
      sequence = 0;
      scenarioStartedAt = Date.now();
      const result = await request.post('http://localhost:4100/__test/reset', {
        headers: { 'X-Magic-Test': 'isolated-local-e2e' },
      });
      expect(result.status()).toBe(200);
      await use(undefined);
    },
    { auto: true },
  ],
});
export { expect };
