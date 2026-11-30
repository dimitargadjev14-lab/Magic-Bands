import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const servers = base.webServer;
if (!Array.isArray(servers)) throw new Error('Expected isolated E2E services');
export default defineConfig({
  ...base,
  testDir: './e2e-staging',
  outputDir: 'test-results/staging',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/staging' }]],
  webServer: servers.map((server, index) =>
    index === servers.length - 1
      ? {
          ...server,
          url: 'http://localhost:3100/health/live',
          env: {
            APP_ENV: 'staging',
            STAGING_USERNAME: 'reviewer',
            STAGING_PASSWORD: 'isolated-e2e-staging-access-password',
          },
        }
      : server,
  ),
});
