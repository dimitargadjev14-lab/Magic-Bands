import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const servers = base.webServer;
if (!Array.isArray(servers)) throw new Error('Expected isolated E2E services');
const emails = ['desktop-chromium', 'mobile-chromium', 'firefox', 'webkit']
  .flatMap((project) => ['customer', 'superadmin'].map((role) => `${role}-${project}@example.test`))
  .join(',');
export default defineConfig({
  ...base,
  testDir: './e2e-preview',
  outputDir: 'test-results/preview',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/preview' }]],
  webServer: servers.map((server, index) =>
    index === 0
      ? server
      : {
          ...server,
          url:
            index === 1 ? 'http://localhost:4100/health/live' : 'http://localhost:3100/health/live',
          ...(index === servers.length - 1
            ? { command: 'pnpm --filter @magic/web build && pnpm --filter @magic/web start' }
            : {}),
          env: {
            ...server.env,
            STAGING_ACCESS_MODE: 'accounts',
            PREVIEW_EMAILS: emails,
            ...(index === servers.length - 1
              ? { APP_ENV: 'staging', TEST_MAIL_ORIGIN: 'http://127.0.0.1:8026' }
              : {}),
          },
        },
  ),
});
