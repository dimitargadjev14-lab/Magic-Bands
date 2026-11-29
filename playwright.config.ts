import { defineConfig, devices } from '@playwright/test';

const database =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
const target = new URL(database);
if (
  target.pathname !== '/magic_bands_test' ||
  !['127.0.0.1', 'localhost'].includes(target.hostname)
) {
  throw new Error('E2E requires the isolated local magic_bands_test database');
}
const projects = [
  { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'mobile-chromium', use: { ...devices['Pixel 5'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit', use: { ...devices['Desktop Safari'] } },
];
const selected = process.env.E2E_PROJECT;
if (selected && !projects.some((project) => project.name === selected))
  throw new Error('Unknown E2E_PROJECT');
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 2,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report/' + (selected ?? 'all') }],
  ],
  outputDir: 'test-results/' + (selected ?? 'all'),
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'pnpm --filter @magic/media start',
      url: 'http://127.0.0.1:59000',
      reuseExistingServer: true,
      timeout: 30000,
    },

    {
      command:
        'pnpm --filter @magic/api db:migrate && pnpm --filter @magic/api db:seed && pnpm --filter @magic/api exec tsx test/admin-fixtures.ts && pnpm --filter @magic/api exec tsx test/e2e-server.ts',
      url: 'http://localhost:4100/products',
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DATABASE_URL: database,
        PORT: '4100',
        WEB_ORIGIN: 'http://localhost:3100',
        MEDIA_BUCKET: 'magic-media-test',
      },
    },
    {
      command: 'pnpm --filter @magic/web start',
      url: 'http://localhost:3100',
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
  projects: selected ? projects.filter((project) => project.name === selected) : projects,
});
